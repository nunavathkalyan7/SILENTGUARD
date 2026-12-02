import base64
import json
import logging
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


logger = logging.getLogger(__name__)


def send_request(provider: str, request: Request) -> None:
    try:
        with urlopen(request, timeout=10):
            pass
    except HTTPError as error:
        logger.warning("%s rejected an alert notification (HTTP %s)", provider, error.code)
        error.close()
    except (URLError, OSError, ValueError) as error:
        logger.warning("%s alert request failed (%s)", provider, type(error).__name__)


def send_alert_email(alert_id: int, message: str) -> None:
    api_key = os.getenv("RESEND_API_KEY")
    sender = os.getenv("ALERT_EMAIL_FROM")
    recipient = os.getenv("ALERT_EMAIL_TO")
    if not all((api_key, sender, recipient)):
        logger.debug("Resend alert delivery is not configured")
        return

    request = Request(
        "https://api.resend.com/emails",
        data=json.dumps({
            "from": sender,
            "to": [recipient],
            "subject": "SilentGuard noise alert",
            "text": message,
        }).encode(),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Idempotency-Key": f"silentguard-alert-{alert_id}",
        },
        method="POST",
    )
    send_request("Resend", request)


def send_alert_sms(message: str) -> None:
    account_sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    sender = os.getenv("TWILIO_FROM_NUMBER")
    recipient = os.getenv("ALERT_SMS_TO")
    if not all((account_sid, auth_token, sender, recipient)):
        logger.debug("Twilio alert delivery is not configured")
        return

    credentials = base64.b64encode(f"{account_sid}:{auth_token}".encode()).decode()
    request = Request(
        f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json",
        data=urlencode({"From": sender, "To": recipient, "Body": message}).encode(),
        headers={
            "Authorization": f"Basic {credentials}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    send_request("Twilio", request)
