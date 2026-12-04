"""
Secure production CLI to create the initial officer account.

Usage:
    python scripts/create_officer.py --name "Block Officer" --email "officer@punjab.gov.in" --phone "+919800000001" --language en
    # or interactively without flags:
    python scripts/create_officer.py
"""
from __future__ import annotations

import argparse
import getpass
import os
import sys
from pathlib import Path

from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.db import engine  # noqa: E402
from app.core.security import hash_password, validate_password_strength  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a real Sunehri officer account.")
    parser.add_argument("--name", default=os.environ.get("OFFICER_NAME"), help="Officer full name")
    parser.add_argument("--email", default=os.environ.get("OFFICER_EMAIL"), help="Officer email address")
    parser.add_argument("--phone", default=os.environ.get("OFFICER_PHONE"), help="Officer phone number (e.g. +919800000001)")
    parser.add_argument(
        "--language",
        default=os.environ.get("OFFICER_LANGUAGE", "en"),
        choices=["en", "hi", "pa"],
        help="Preferred UI language (en, hi, pa; default: en)",
    )
    args = parser.parse_args()

    name = (args.name or input("Officer name: ")).strip()
    email = (args.email or input("Officer email (optional if phone provided): ")).strip() or None
    phone = (args.phone or input("Officer phone (optional if email provided): ")).strip() or None
    language = args.language

    if not name or len(name) < 2:
        print("Error: --name must be at least 2 characters.", file=sys.stderr)
        sys.exit(1)
    if not email and not phone:
        print("Error: at least one of --email or --phone is required.", file=sys.stderr)
        sys.exit(1)

    password = os.environ.get("OFFICER_PASSWORD")
    if not password:
        password = getpass.getpass("Officer password (min 8 chars, letter + digit): ")
        confirm = getpass.getpass("Confirm password: ")
        if password != confirm:
            print("Error: passwords do not match.", file=sys.stderr)
            sys.exit(1)

    pw_err = validate_password_strength(password)
    if pw_err:
        print(f"Error: {pw_err}", file=sys.stderr)
        sys.exit(1)

    pw_hash = hash_password(password)
    with engine.begin() as conn:
        dup = conn.execute(
            text("""
                SELECT id, email, phone
                FROM users
                WHERE (:email IS NOT NULL AND email = :email)
                   OR (:phone IS NOT NULL AND phone = :phone)
                LIMIT 1
            """),
            {"email": email, "phone": phone},
        ).mappings().first()

        if dup is not None:
            print(
                f"Error: a user already exists with that email or phone (existing user_id={dup['id']}).",
                file=sys.stderr,
            )
            sys.exit(1)

        user_id = conn.execute(
            text("""
                INSERT INTO users (name, phone, email, password_hash, role, language)
                VALUES (:name, :phone, :email, :pw, 'officer', :lang)
                RETURNING id
            """),
            {
                "name": name,
                "phone": phone,
                "email": email,
                "pw": pw_hash,
                "lang": language,
            },
        ).scalar()

    print(f"Created officer account (user_id={user_id}, language={language}).")
    print("You can now log in at /login with your email/phone and password.")


if __name__ == "__main__":
    main()
