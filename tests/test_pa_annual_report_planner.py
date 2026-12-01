"""Coverage for the Pennsylvania annual report planner page and discovery links."""

import pytest

from authentic_dynamics import create_app


@pytest.fixture
def client():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test",
        "WTF_CSRF_ENABLED": False,
        "SQLALCHEMY_DATABASE_URI": "sqlite://",
    })
    return app.test_client()


def test_planner_page_renders_accessible_controls_and_official_sources(client):
    response = client.get("/pa-annual-report-planner")
    page = response.get_data(as_text=True)

    assert response.status_code == 200
    assert page.count("<h1>") == 1
    assert 'data-pa-report-planner' in page
    assert 'id="entity-type"' in page
    assert 'id="report-year"' in page
    assert 'id="formation-year"' in page
    assert 'id="remember-plan"' in page
    assert 'aria-live="polite"' in page
    assert 'css/pa-annual-report-planner.css' in page
    assert 'js/pa-annual-report-planner.mjs' in page
    assert 'November 30, 2026' in page
    assert 'https://file.dos.pa.gov/' in page
    assert 'https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/annual-reports.html' in page
    assert 'https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/certificates-of-annual-registration' in page
    current_year = int(page.split('data-current-year="', 1)[1].split('"', 1)[0])
    assert f'value="{current_year}" selected' in page
    assert f'value="{current_year + 1}"' in page

    for asset in ("css/pa-annual-report-planner.css", "js/pa-annual-report-planner.mjs",
                  "js/pa-annual-report-planner-core.mjs"):
        asset_response = client.get(f"/static/{asset}")
        assert asset_response.status_code == 200
        assert asset_response.data


def test_planner_is_discoverable_in_global_footer_but_kept_out_of_sitemap(client):
    page = client.get("/").get_data(as_text=True)
    assert 'href="/pa-annual-report-planner"' in page
    sitemap = client.get("/sitemap.xml").get_data(as_text=True)
    assert "/pa-annual-report-planner" not in sitemap


def test_planner_is_read_only_and_does_not_accept_submissions(client):
    response = client.get("/pa-annual-report-planner")
    assert response.status_code == 200
    assert client.post("/pa-annual-report-planner").status_code == 405
