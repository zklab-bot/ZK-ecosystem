"""Validators for AI worker inputs and outputs."""

import logging

logger = logging.getLogger(__name__)


def validate_dossier_output(dossier: dict) -> tuple[bool, list[str]]:
    """Validate that a generated dossier has all required fields."""
    errors: list[str] = []

    required_fields = [
        "summary",
        "services",
        "differentiators",
        "brandTone",
        "faq",
        "seoKeywords",
        "marketScore",
    ]

    for field in required_fields:
        if field not in dossier:
            errors.append(f"Missing required field: {field}")

    # Validate types
    if "summary" in dossier and not isinstance(dossier["summary"], str):
        errors.append("summary must be a string")

    if "services" in dossier:
        if not isinstance(dossier["services"], list):
            errors.append("services must be a list")
        elif len(dossier["services"]) < 3:
            errors.append("services should have at least 3 items")

    if "differentiators" in dossier:
        if not isinstance(dossier["differentiators"], list):
            errors.append("differentiators must be a list")

    if "faq" in dossier:
        if not isinstance(dossier["faq"], list):
            errors.append("faq must be a list")
        else:
            for i, item in enumerate(dossier["faq"]):
                if not isinstance(item, dict):
                    errors.append(f"faq[{i}] must be an object")
                elif "question" not in item or "answer" not in item:
                    errors.append(
                        f"faq[{i}] must have 'question' and 'answer'"
                    )

    if "seoKeywords" in dossier:
        if not isinstance(dossier["seoKeywords"], list):
            errors.append("seoKeywords must be a list")

    if "marketScore" in dossier:
        score = dossier["marketScore"]
        if not isinstance(score, (int, float)):
            errors.append("marketScore must be a number")
        elif score < 0 or score > 10:
            errors.append("marketScore must be between 0 and 10")

    is_valid = len(errors) == 0

    if not is_valid:
        logger.warning(
            f"Dossier validation failed: {errors}"
        )

    return is_valid, errors


def validate_website_html(html: str) -> tuple[bool, list[str]]:
    """Validate that generated HTML meets minimum quality standards."""
    errors: list[str] = []

    if not html or len(html) < 500:
        errors.append("HTML content is too short (< 500 chars)")
        return False, errors

    html_lower = html.lower()

    # Required elements
    checks = {
        "<!doctype html>": "Missing DOCTYPE declaration",
        "<html": "Missing <html> tag",
        "<head": "Missing <head> tag",
        "<body": "Missing <body> tag",
        "</html>": "Missing closing </html> tag",
        "<title": "Missing <title> tag",
        "tailwindcss": "Missing Tailwind CSS CDN",
    }

    for pattern, error_msg in checks.items():
        if pattern not in html_lower:
            errors.append(error_msg)

    # Check for ZK Lab footer
    if "zk lab" not in html_lower:
        errors.append("Missing 'ZK Lab' in footer")

    # Check for responsive meta tag
    if "viewport" not in html_lower:
        errors.append("Missing viewport meta tag")

    is_valid = len(errors) == 0

    if not is_valid:
        logger.warning(f"HTML validation failed: {errors}")

    return is_valid, errors


def validate_lead_data(lead_data: dict) -> tuple[bool, list[str]]:
    """Validate lead data before processing."""
    errors: list[str] = []

    if not lead_data.get("name") and not lead_data.get("businessName"):
        errors.append("Lead must have a name or businessName")

    if not lead_data.get("city"):
        errors.append("Lead must have a city")

    if not lead_data.get("category"):
        errors.append("Lead must have a category")

    return len(errors) == 0, errors
