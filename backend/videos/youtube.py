"""The boundary to the YouTube Data API. Nothing else calls it."""

import hashlib
import re
from dataclasses import dataclass
from datetime import date
from html import unescape
from typing import Any
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

import httpx2
from django.conf import settings
from django.core.cache import cache
from django.db.models import F
from django.utils import timezone

from videos.models import SearchQuota

TIMEOUT_SECONDS = 15
# The most that one search returns, for the same share of the daily limit.
MAX_RESULTS = 50
MAX_DETAILS = 50
CACHE_SECONDS = 24 * 60 * 60
# YouTube counts its days in this time zone.
QUOTA_ZONE = ZoneInfo("America/Los_Angeles")
VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
LINK_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}


class YouTubeUnavailable(Exception):
    """YouTube did not answer, or refused the request."""


class SearchLimitReached(Exception):
    """No searches are left today."""


@dataclass(frozen=True)
class Details:
    youtube_id: str
    title: str
    channel: str
    description: str
    published_on: date
    seconds: int
    language: str
    view_count: int | None
    subscriber_count: int | None


def video_id_in(text: str) -> str | None:
    """The id in a pasted YouTube link, or None if the text is not one."""
    try:
        parts = urlsplit(text.strip())
    except ValueError:
        return None
    if parts.scheme not in ("http", "https"):
        return None
    if parts.hostname == "youtu.be":
        candidate = parts.path.strip("/")
    elif parts.hostname in LINK_HOSTS and parts.path == "/watch":
        candidate = parse_qs(parts.query).get("v", [""])[0]
    elif parts.hostname in LINK_HOSTS:
        kind, _, rest = parts.path.strip("/").partition("/")
        candidate = rest if kind in ("shorts", "live", "embed") else ""
    else:
        return None
    return candidate if VIDEO_ID.fullmatch(candidate) else None


def search(query: str, language: str) -> list[Details]:
    """Videos that can be played here, in YouTube's order. The same search is reused for a day."""
    key = "youtube-search:" + hashlib.sha256(f"{language}\n{query.lower()}".encode()).hexdigest()
    ids: list[str] | None = cache.get(key)
    if ids is None:
        _use_a_search()
        body = _get(
            "search",
            part="id",
            q=query,
            type="video",
            videoEmbeddable="true",
            videoSyndicated="true",
            safeSearch="strict",
            regionCode="IN",
            relevanceLanguage=language,
            maxResults=MAX_RESULTS,
        )
        ids = list(dict.fromkeys(item["id"]["videoId"] for item in body.get("items", [])))
        cache.set(key, ids, CACHE_SECONDS)
    return details(ids)


def details(ids: list[str]) -> list[Details]:
    """Details in the order asked for, without videos that are gone, live or not embeddable."""
    if not ids:
        return []
    body = _get(
        "videos", part="snippet,contentDetails,status,statistics", id=",".join(ids[:MAX_DETAILS])
    )
    items = {
        item["id"]: item
        for item in body.get("items", [])
        if item["status"].get("embeddable")
        and item["snippet"].get("liveBroadcastContent", "none") == "none"
    }
    subscribers = _subscribers({item["snippet"]["channelId"] for item in items.values()})
    return [_details(items[key], subscribers) for key in ids if key in items]


def _subscribers(channel_ids: set[str]) -> dict[str, int]:
    """Subscribers of each channel that shows them."""
    if not channel_ids:
        return {}
    body = _get("channels", part="statistics", id=",".join(sorted(channel_ids)))
    return {
        item["id"]: int(item["statistics"]["subscriberCount"])
        for item in body.get("items", [])
        if not item["statistics"].get("hiddenSubscriberCount")
        and "subscriberCount" in item["statistics"]
    }


def _details(item: dict[str, Any], subscribers: dict[str, int]) -> Details:
    snippet = item["snippet"]
    return Details(
        youtube_id=item["id"],
        title=unescape(snippet["title"])[:200],
        channel=unescape(snippet["channelTitle"])[:200],
        description=snippet.get("description", "")[:500],
        published_on=date.fromisoformat(snippet["publishedAt"][:10]),
        seconds=_seconds(item["contentDetails"].get("duration", "")),
        language=snippet.get("defaultAudioLanguage", "")[:20],
        view_count=int(views) if (views := item.get("statistics", {}).get("viewCount")) else None,
        subscriber_count=subscribers.get(snippet["channelId"]),
    )


def _seconds(duration: str) -> int:
    match = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", duration)
    days, hours, minutes, seconds = (
        (int(part or 0) for part in match.groups()) if match else [0] * 4
    )
    return ((days * 24 + hours) * 60 + minutes) * 60 + seconds


def _use_a_search() -> None:
    today = timezone.now().astimezone(QUOTA_ZONE).date()
    SearchQuota.objects.get_or_create(day=today)
    # One statement, so that searches at the same moment cannot pass the limit together.
    if not SearchQuota.objects.filter(day=today, used__lt=settings.YOUTUBE_DAILY_SEARCHES).update(
        used=F("used") + 1
    ):
        raise SearchLimitReached


def _get(resource: str, **params: str | int) -> dict[str, Any]:
    try:
        response = httpx2.get(
            f"{settings.YOUTUBE_API_URL}/{resource}",
            params=params,
            headers={"x-goog-api-key": settings.YOUTUBE_API_KEY},
            timeout=TIMEOUT_SECONDS,
        )
        body: dict[str, Any] = response.json()
    except (httpx2.HTTPError, ValueError) as error:
        raise YouTubeUnavailable(type(error).__name__) from error
    if response.status_code == httpx2.codes.OK:
        return body
    reasons = [item.get("reason") for item in body.get("error", {}).get("errors", [])]
    if "quotaExceeded" in reasons:
        raise SearchLimitReached
    raise YouTubeUnavailable(f"{response.status_code} {reasons}")
