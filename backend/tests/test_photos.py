from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from hazards.models import HazardReport

REPORT = {"category": "ice", "text": "Ice", "location": "51.1,71.4"}
ORIENTATION, GPS = 0x0112, 0x8825


def image_file(kind="JPEG", size=(80, 40), **options):
    file = BytesIO()
    Image.new("RGB", size, "red").save(file, kind, **options)
    return file.getvalue()


def send(browser, content, name="photo.jpg"):
    return browser.post("/api/hazards", REPORT | {"photo": SimpleUploadedFile(name, content)})


@pytest.mark.parametrize("kind", ["JPEG", "PNG"])
def test_the_author_sees_the_sent_photo(signed_in, citizen, kind):
    browser = signed_in(citizen)
    report = send(browser, image_file(kind)).json()
    assert report["has_photo"]
    photo = browser.get(f"/api/hazards/{report['id']}/photo")
    assert photo.headers["Content-Type"] == "image/jpeg"
    assert Image.open(BytesIO(photo.getvalue())).size == (80, 40)


def test_nfr_07_place_and_comment_are_removed_and_the_photo_is_turned(
    signed_in, citizen, photo_dir
):
    exif = Image.Exif()
    exif[ORIENTATION] = 6  # the phone was held upright
    exif.get_ifd(GPS)[1] = "N"
    exif.get_ifd(GPS)[2] = (51.0, 7.0, 30.0)
    original = image_file(exif=exif, comment=b"taken at home")
    assert Image.open(BytesIO(original)).getexif().get_ifd(GPS)  # the sent file has the place

    send(signed_in(citizen), original)
    [stored] = photo_dir.iterdir()
    with Image.open(stored) as photo:
        assert not photo.getexif()
        assert "comment" not in photo.info
        assert photo.size == (40, 80)
    assert b"home" not in stored.read_bytes()


def test_a_large_photo_is_made_smaller(signed_in, citizen, photo_dir):
    send(signed_in(citizen), image_file(size=(4000, 1000)))
    [stored] = photo_dir.iterdir()
    assert Image.open(stored).size == (1600, 400)


@pytest.mark.parametrize(
    ("content", "name"),
    [
        (b"<script>alert(1)</script>", "photo.jpg"),
        (image_file("GIF"), "photo.jpg"),
        (image_file()[:200], "photo.jpg"),
        (image_file() + b"0" * 5 * 1024**2, "photo.jpg"),
    ],
    ids=["a script", "another format", "a broken file", "more than 5 MB"],
)
def test_other_files_are_rejected(signed_in, citizen, photo_dir, content, name):
    answer = send(signed_in(citizen), content, name)
    assert answer.status_code == 400
    assert list(answer.json()) == ["photo"]
    assert not HazardReport.objects.exists()
    assert not photo_dir.exists()


def test_a_picture_with_too_many_pixels_is_rejected(signed_in, citizen, monkeypatch):
    monkeypatch.setattr("hazards.photos.MAX_PHOTO_PIXELS", 1000)
    answer = send(signed_in(citizen), image_file())
    assert answer.json() == {"photo": ["This photo has too many pixels."]}


def test_at_08_a_photo_is_public_only_while_the_report_is_approved(
    client, signed_in, citizen, administrator, django_user_model
):
    report = HazardReport.objects.get(
        pk=send(signed_in(citizen), image_file()).json()["id"]
    )
    address = f"/api/hazards/{report.id}/photo"
    stranger = signed_in(django_user_model.objects.create_user("other@example.test", "password-x"))

    def answers():
        return [b.get(address).status_code for b in (client, stranger, signed_in(citizen), signed_in(administrator))]

    assert answers() == [404, 404, 200, 200]
    HazardReport.objects.update(status="approved")
    assert answers() == [200, 200, 200, 200]
    HazardReport.objects.update(status="rejected")
    assert answers() == [404, 404, 200, 200]


def test_a_report_without_a_photo_has_no_photo_address(client, make_report):
    assert client.get(f"/api/hazards/{make_report('approved').id}/photo").status_code == 404


def test_a_lost_file_is_404(client, make_report):
    report = make_report("approved", photo="lost.jpg")
    assert client.get(f"/api/hazards/{report.id}/photo").status_code == 404
