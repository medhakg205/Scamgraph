from app.extraction import extract_indicators, normalize_phone, normalize_url, url_host


def test_phone_formats_match():
    a = extract_indicators("call +91 90000 11111")["phones"]
    b = extract_indicators("call 90000-11111 now")["phones"]
    c = extract_indicators("call 090000 11111")["phones"]
    assert a == b == c == ["+919000011111"]


def test_date_is_not_a_phone():
    assert extract_indicators("sent on 2026-12-08 10:00")["phones"] == []
    assert normalize_phone("2026-12-08 10") is None


def test_email_and_payment_id_are_separate():
    found = extract_indicators("mail hr@fake-intern.example or pay fakehr@upi")
    assert found["emails"] == ["hr@fake-intern.example"]
    assert found["payment_ids"] == ["fakehr@upi"]


def test_url_cleanup():
    found = extract_indicators("go to HTTPS://Apply.Fake-Intern.example/Form, quickly (www.other.example).")
    assert found["urls"] == ["https://apply.fake-intern.example/Form", "http://www.other.example"]
    assert url_host("http://www.other.example/x") == "other.example"


def test_normalize_url_rejects_junk():
    assert normalize_url("not a url") is None
    assert normalize_url("") is None


def test_no_indicators():
    assert extract_indicators("hello there") == {"urls": [], "phones": [], "emails": [], "payment_ids": []}


def test_payment_id_before_full_stop():
    assert extract_indicators("pay via UPI to techevents@upi. Thanks")["payment_ids"] == ["techevents@upi"]
    assert extract_indicators("mail me at a.b@site.example.")["emails"] == ["a.b@site.example"]
    assert extract_indicators("mail me at a.b@site.example.")["payment_ids"] == []
