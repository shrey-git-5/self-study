from typing import Any, ClassVar

from rest_framework import serializers

from learning.models import Lesson
from study.models import KnowledgeTest, OwnNote, Question, VideoNotes
from study.testing import OPTIONS
from videos.models import LessonVideo, Video


class VideoSerializer(serializers.ModelSerializer[Video]):
    class Meta:
        model = Video
        fields: ClassVar[list[str]] = [
            "youtube_id",
            "title",
            "channel",
            "published_on",
            "seconds",
            "view_count",
            "subscriber_count",
        ]


class LessonVideoSerializer(serializers.ModelSerializer[LessonVideo]):
    video = VideoSerializer()

    class Meta:
        model = LessonVideo
        fields: ClassVar[list[str]] = ["video", "why", "is_chosen"]


class VideoNotesSerializer(serializers.ModelSerializer[VideoNotes]):
    sections = serializers.SerializerMethodField()

    class Meta:
        model = VideoNotes
        fields: ClassVar[list[str]] = [
            "summary",
            "summary_parts",
            "key_points",
            "terms",
            "sections",
            "unclear",
            "outdated",
        ]

    def get_sections(self, notes: VideoNotes) -> list[dict[str, Any]]:
        # Notes written before steps existed do not have them.
        return [{"steps": [], **section} for section in notes.sections]


class OwnNoteSerializer(serializers.ModelSerializer[OwnNote]):
    youtube_id = serializers.CharField(source="video.youtube_id", default=None, read_only=True)

    class Meta:
        model = OwnNote
        fields: ClassVar[list[str]] = ["id", "text", "at_seconds", "youtube_id", "created_at"]


class QuestionSerializer(serializers.ModelSerializer[Question]):
    youtube_id = serializers.CharField(source="video.youtube_id", default=None, read_only=True)

    class Meta:
        model = Question
        fields: ClassVar[list[str]] = [
            "id",
            "text",
            "answer",
            "from_video",
            "times",
            "youtube_id",
            "created_at",
        ]
        read_only_fields: ClassVar[list[str]] = ["answer", "from_video", "times", "created_at"]


class KnowledgeTestSerializer(serializers.ModelSerializer[KnowledgeTest]):
    """The answers and explanations are left out until the test is submitted."""

    path_title = serializers.CharField(source="path.title", read_only=True)
    lesson_title = serializers.CharField(source="lesson.title", default=None, read_only=True)
    questions = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeTest
        fields: ClassVar[list[str]] = [
            "id",
            "kind",
            "path",
            "path_title",
            "lesson",
            "lesson_title",
            "questions",
            "answers",
            "correct_count",
            "submitted_at",
        ]

    def get_questions(self, test: KnowledgeTest) -> list[dict[str, Any]]:
        # Tests written before levels existed have neither a level nor a topic.
        if test.submitted_at:
            sent = ("prompt", "options", "correct", "explanation", "lesson_id", "lesson_title")
            return [
                {key: question.get(key) for key in (*sent, "level", "topic")}
                for question in test.questions
            ]
        return [
            {key: question.get(key) for key in ("prompt", "options", "level")}
            for question in test.questions
        ]


class TestSummarySerializer(serializers.ModelSerializer[KnowledgeTest]):
    path_title = serializers.CharField(source="path.title", read_only=True)
    lesson_title = serializers.CharField(source="lesson.title", default=None, read_only=True)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeTest
        fields: ClassVar[list[str]] = [
            "id",
            "kind",
            "path",
            "path_title",
            "lesson",
            "lesson_title",
            "question_count",
            "correct_count",
            "submitted_at",
        ]

    def get_question_count(self, test: KnowledgeTest) -> int:
        return len(test.questions)


class NotesLibrarySerializer(serializers.ModelSerializer[Lesson]):
    """A lesson with something to read again."""

    path_id = serializers.IntegerField(source="module.path_id")
    path_title = serializers.CharField(source="module.path.title")
    summary = serializers.CharField(allow_null=True)
    own_notes = OwnNoteSerializer(many=True)

    class Meta:
        model = Lesson
        fields: ClassVar[list[str]] = [
            "id",
            "title",
            "path_id",
            "path_title",
            "summary",
            "own_notes",
        ]


class VideoLookupSerializer(serializers.Serializer[dict[str, str]]):
    q = serializers.CharField(max_length=300, min_length=2)


class ProgressSerializer(serializers.Serializer[dict[str, Any]]):
    position_seconds = serializers.IntegerField(min_value=0, max_value=1_000_000, required=False)
    completed = serializers.BooleanField(required=False)


class ChooseVideoSerializer(serializers.Serializer[dict[str, str]]):
    youtube_id = serializers.CharField(max_length=20)


class PathTestSerializer(serializers.Serializer[dict[str, str]]):
    kind = serializers.ChoiceField(
        choices=[KnowledgeTest.Kind.START.value, KnowledgeTest.Kind.FINAL.value]
    )


class AnswersSerializer(serializers.Serializer[dict[str, Any]]):
    answers = serializers.ListField(
        child=serializers.IntegerField(min_value=0, max_value=OPTIONS - 1, allow_null=True),
        max_length=50,
    )
