from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("learning", "0004_move_answers")]

    operations = [
        migrations.RemoveField(model_name="learnerprofile", name="details"),
        migrations.RemoveField(model_name="learnerprofile", name="topics"),
    ]
