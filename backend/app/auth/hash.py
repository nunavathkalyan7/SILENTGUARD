import bcrypt


def _password_bytes(password: str) -> bytes:
    # Preserve the 72-byte limit used for existing Passlib bcrypt hashes.
    return password.encode("utf-8")[:72]

def hash_password(password: str):
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("ascii")

def verify_password(
    plain_password: str,
    hashed_password: str
):
    try:
        return bcrypt.checkpw(_password_bytes(plain_password), hashed_password.encode("ascii"))
    except (ValueError, AttributeError):
        return False
