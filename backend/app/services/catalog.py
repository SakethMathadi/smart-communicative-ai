"""Curated sign language media catalog and lookup service."""
import re
from typing import Optional, Dict, Any, List
from pydantic import BaseModel


class SignCatalogEntry(BaseModel):
    catalog_id: str
    gloss: str
    description: str
    keywords: List[str]
    media_url: str


# Curated catalog of verified Indian Sign Language (ISL) high-frequency concepts
SIGN_CATALOG: Dict[str, SignCatalogEntry] = {
    "isl_hello": SignCatalogEntry(
        catalog_id="isl_hello",
        gloss="HELLO",
        description="Open flat right hand moves outward from forehead in a saluting arc",
        keywords=["hello", "hi", "hey", "greetings", "namaste"],
        media_url="/assets/isl/signs/hello.mp4",
    ),
    "isl_thank_you": SignCatalogEntry(
        catalog_id="isl_thank_you",
        gloss="THANK-YOU",
        description="Fingertips touch chin and move forward and down toward partner",
        keywords=["thank you", "thanks", "thankyou", "dhanyavaad", "grateful"],
        media_url="/assets/isl/signs/thank_you.mp4",
    ),
    "isl_help": SignCatalogEntry(
        catalog_id="isl_help",
        gloss="HELP",
        description="Closed fist with thumb upright placed on open flat supporting palm and lifted upward",
        keywords=["help", "please help", "assist", "assistance", "emergency"],
        media_url="/assets/isl/signs/help.mp4",
    ),
    "isl_yes": SignCatalogEntry(
        catalog_id="isl_yes",
        gloss="YES",
        description="Closed fist nods up and down at wrist like a head nodding",
        keywords=["yes", "yeah", "yep", "correct", "agree", "haan"],
        media_url="/assets/isl/signs/yes.mp4",
    ),
    "isl_no": SignCatalogEntry(
        catalog_id="isl_no",
        gloss="NO",
        description="Index and middle fingers snap down against thumb",
        keywords=["no", "nope", "nahi", "incorrect", "disagree"],
        media_url="/assets/isl/signs/no.mp4",
    ),
    "isl_water": SignCatalogEntry(
        catalog_id="isl_water",
        gloss="WATER",
        description="W-handshape index, middle, and ring fingers tap gently against chin",
        keywords=["water", "drink water", "paani"],
        media_url="/assets/isl/signs/water.mp4",
    ),
    "isl_doctor": SignCatalogEntry(
        catalog_id="isl_doctor",
        gloss="DOCTOR",
        description="Fingertips tap inside of non-dominant wrist checking radial pulse",
        keywords=["doctor", "hospital", "clinic", "physician", "medic"],
        media_url="/assets/isl/signs/doctor.mp4",
    ),
    "isl_please": SignCatalogEntry(
        catalog_id="isl_please",
        gloss="PLEASE",
        description="Flat palm rubs in gentle circular motion over the chest",
        keywords=["please", "kripya", "request"],
        media_url="/assets/isl/signs/please.mp4",
    ),
    "isl_pain": SignCatalogEntry(
        catalog_id="isl_pain",
        gloss="PAIN",
        description="Two index fingers jab toward each other with tense facial grimace",
        keywords=["pain", "hurt", "hurting", "ache", "dard"],
        media_url="/assets/isl/signs/pain.mp4",
    ),
    "isl_food": SignCatalogEntry(
        catalog_id="isl_food",
        gloss="FOOD",
        description="Flattened O-hand brings food toward mouth twice",
        keywords=["food", "eat", "eating", "hungry", "meal", "khana"],
        media_url="/assets/isl/signs/food.mp4",
    ),
    "isl_good_morning": SignCatalogEntry(
        catalog_id="isl_good_morning",
        gloss="GOOD-MORNING",
        description="Sign for GOOD followed by sun rising over horizontal arm",
        keywords=["good morning", "morning"],
        media_url="/assets/isl/signs/good_morning.mp4",
    ),
    "isl_stop": SignCatalogEntry(
        catalog_id="isl_stop",
        gloss="STOP",
        description="Open hand comes down sharply edge-first onto open flat palm",
        keywords=["stop", "halt", "pause", "wait"],
        media_url="/assets/isl/signs/stop.mp4",
    ),
}


def normalize_text_for_lookup(text: str) -> str:
    """Strip punctuation and whitespace for catalog keyword matching."""
    cleaned = re.sub(r"[^\w\s]", "", text).strip().lower()
    return cleaned


def lookup_sign_media(text: str) -> Optional[SignCatalogEntry]:
    """
    Look up text in the curated sign catalog.
    Matches exact keywords or primary phrases.
    Returns SignCatalogEntry if found, or None if unsupported.
    """
    normalized = normalize_text_for_lookup(text)
    if not normalized:
        return None

    for entry in SIGN_CATALOG.values():
        for kw in entry.keywords:
            if normalized == kw or normalized == normalize_text_for_lookup(kw):
                return entry
            # Substring match if full keyword is contained as a distinct word
            if f" {kw} " in f" {normalized} ":
                return entry

    return None
