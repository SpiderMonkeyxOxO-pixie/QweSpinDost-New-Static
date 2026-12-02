"""Writes the Telegram QR code for the contact section and reads it back to prove it is correct (needs OpenCV)."""
from pathlib import Path
import cv2

link = 'https://t.me/spindostpromoagent'
# Named after the handle: images are cached for 30 days, so a QR for a new link needs a new file name
# (and src/components/inquiry.html must point to it).
out = Path(__file__).resolve().parent.parent / 'public/assets/social/telegram-promoagent-qr.png'
code = cv2.QRCodeEncoder_create().encode(link)
code = code if code.ndim == 2 else cv2.cvtColor(code, cv2.COLOR_BGR2GRAY)
code = cv2.copyMakeBorder(code, 2, 2, 2, 2, cv2.BORDER_CONSTANT, value=255)  # quiet zone
side = code.shape[0] * 10
cv2.imwrite(str(out), cv2.resize(code, (side, side), interpolation=cv2.INTER_NEAREST))
decoded = cv2.QRCodeDetector().detectAndDecode(cv2.imread(str(out)))[0]
assert decoded == link, f'QR reads back as {decoded!r}'
print('QR ok:', decoded, side, 'px')
