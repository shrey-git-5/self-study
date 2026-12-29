from django.urls import path

from study import views

urlpatterns = [
    path("lessons/<int:pk>/study/", views.LessonStudyView.as_view(), name="lesson-study"),
    path("lessons/<int:pk>/progress/", views.LessonProgressView.as_view(), name="lesson-progress"),
    path("lessons/<int:pk>/videos/", views.LessonVideosView.as_view(), name="lesson-videos"),
    path("lessons/<int:pk>/videos/search/", views.VideoSearchView.as_view(), name="lesson-search"),
    path("lessons/<int:pk>/video/", views.LessonVideoChoiceView.as_view(), name="lesson-video"),
    path("lessons/<int:pk>/notes/", views.LessonNotesView.as_view(), name="lesson-notes"),
    path("lessons/<int:pk>/notes.pdf", views.LessonNotesPdfView.as_view(), name="lesson-notes-pdf"),
    path(
        "lessons/<int:pk>/own-notes/", views.LessonOwnNotesView.as_view(), name="lesson-own-notes"
    ),
    path(
        "lessons/<int:pk>/questions/", views.LessonQuestionsView.as_view(), name="lesson-questions"
    ),
    path("lessons/<int:pk>/test/", views.LessonTestView.as_view(), name="lesson-test"),
    path("own-notes/<int:pk>/", views.OwnNoteView.as_view(), name="own-note"),
    path("notes/", views.NotesLibraryView.as_view(), name="notes"),
    path("paths/<int:pk>/tests/", views.PathTestView.as_view(), name="path-tests"),
    path("tests/", views.TestListView.as_view(), name="tests"),
    path("tests/<int:pk>/", views.TestView.as_view(), name="test"),
    path("tests/<int:pk>/answers/", views.TestAnswersView.as_view(), name="test-answers"),
    path("tests/<int:pk>/notes.pdf", views.TestNotesPdfView.as_view(), name="test-notes-pdf"),
]
