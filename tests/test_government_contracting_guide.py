"""Regression checks for the Central PA government-contracting guide."""

from authentic_dynamics.blog import get_blog_post


def test_guide_routes_central_pa_businesses_to_their_regional_apex():
    post = get_blog_post("central-pa-government-contracting")
    assert post is not None
    assert post["category"] == "Business growth"
    assert post["card_label"] == "Business guide"
    body = post["body_html"]

    assert "https://seda-cog.org/departments/apex/" in body
    assert "https://www.sba.gov/about-sba/sba-locations/headquarters/office-of-government-contracting/" in body
    assert "sedapta@seda-cog.org" in body
    for county in ("Cumberland", "Dauphin", "Lancaster", "Lebanon", "Perry", "York"):
        assert county in body


def test_guide_distinguishes_state_costars_and_federal_registration():
    body = get_blog_post("central-pa-government-contracting")["body_html"]
    for source in (
        "https://www.pa.gov/services/dgs/register-as-a-commonwealth-supplier",
        "https://www.pa.gov/agencies/dgs/doing-business-with-the-commonwealth/procurement-resources/supplier-service-center",
        "https://www.pa.gov/services/dgs/register-as-a-costar-supplier",
        "https://www.emarketplace.state.pa.us/",
        "https://www.dgs.internet.state.pa.us/EAlerts_V2/Login.aspx",
        "https://sam.gov/entity-registration",
        "https://www.sba.gov/counseling/prime-and-subcontracting/",
    ):
        assert source in body
    assert "must register before bidding" in body
    assert "desktop or laptop with Microsoft Edge or Google Chrome" in body
    assert "IRS-issued nine-digit EIN" in body
    assert "available to registered suppliers and the general public" in body
    assert "separate from simply having a Commonwealth vendor account" in body
    assert "active entity registration is required to bid as a prime awardee" in body
    assert "renewed every 365 days" in body
    assert "registration and Unique Entity ID service is free" in body


def test_guide_has_native_interactions_and_discloses_no_saved_checklist():
    body = get_blog_post("central-pa-government-contracting")["body_html"]
    assert body.count("<details>") == 4
    assert body.count('type="checkbox"') == 6
    assert "not saved or sent to Authentic Dynamics" in body
    assert "Print the page or bookmark this guide" in body
    assert "checked November 29, 2026" in body
    assert "administrative-fee step" in body
    assert "Check the current fee schedule" in body
