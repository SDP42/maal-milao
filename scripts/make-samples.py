# Draws the made-up grain bill and packet used for trying the app. Nothing here is a real bill, shop or label.
# Usage: python3 scripts/make-samples.py
from PIL import Image, ImageDraw, ImageFilter, ImageFont

F = "/System/Library/Fonts/Supplemental/"
font = lambda name, size: ImageFont.truetype(F + name + ".ttf", size)
INK, LINE = (43, 38, 62), (150, 145, 140)


def lay(paper, table, turn, spot):
    """Puts the sheet on a table, a little turned, with a soft shadow."""
    sheet = paper.convert("RGBA").rotate(turn, expand=True, resample=Image.BICUBIC)
    shade = Image.new("RGBA", sheet.size, (0, 0, 0, 0)); shade.paste((0, 0, 0, 110), mask=sheet.getchannel("A"))
    table.paste(shade.filter(ImageFilter.GaussianBlur(9)), (spot[0] + 6, spot[1] + 12), shade.filter(ImageFilter.GaussianBlur(9)))
    table.paste(sheet, spot, sheet)
    return table


def grain_bill():
    p = Image.new("RGB", (1180, 760), (254, 252, 245)); d = ImageDraw.Draw(p)
    mono, bold = font("Courier New", 27), font("Courier New Bold", 27)
    d.text((44, 34), "SHREE TRADERS", font=font("Arial Bold", 48), fill=(24, 84, 62))
    d.text((44, 98), "Wholesale Grain and Oil (SAMPLE BILL)", font=mono, fill=INK); d.text((44, 134), "Bill No: ST-431", font=mono, fill=INK); d.text((44, 170), "To: Sample Kirana Store", font=mono, fill=INK)
    for y, t in [(98, "TAX INVOICE"), (134, "Date: 25-12-2026"), (170, "Credit: 10 days")]: d.text((1136, y), t, font=mono, fill=INK, anchor="ra")
    rows = [("1", "SUGAR M-30 LOOSE", "50 KG", "42.00", "2100.00"), ("2", "BASMATI RICE 25KG", "2 BAG", "1450.00", "2900.00"), ("3", "TOOR DAL", "30 KG", "118.00", "3540.00"), ("4", "MUSTARD OIL 1L", "12 PCS", "148.00", "1776.00")]
    xs = [44, 130, 560, 740, 930, 1136]
    y = 224
    for i, r in enumerate([("Sr", "Particulars", "Qty", "Rate", "Amount"), *rows]):
        for k, cell in enumerate(r):
            left = k == 1
            d.rectangle((xs[k], y, xs[k + 1], y + 62), outline=LINE, width=2)
            d.text((xs[k] + 14 if left else xs[k + 1] - 14, y + 17), cell, font=bold if i == 0 else mono, fill=(20, 18, 30), anchor="la" if left else "ra")
        y += 62
    d.rectangle((44, y, 930, y + 62), outline=LINE, width=2); d.rectangle((930, y, 1136, y + 62), outline=LINE, width=2)
    d.text((916, y + 17), "GRAND TOTAL", font=bold, fill=(20, 18, 30), anchor="ra"); d.text((1122, y + 17), "10316.00", font=bold, fill=(20, 18, 30), anchor="ra")
    d.text((44, y + 92), "Goods once sold will not be taken back.", font=mono, fill=INK); d.text((1136, y + 92), "Auth. sign: R. Shah", font=mono, fill=INK, anchor="ra")
    lay(p, Image.new("RGB", (1280, 900), (118, 96, 72)), -1.4, (42, 48)).save("public/samples/bill-grain.jpg", quality=86)


def packet():
    p = Image.new("RGB", (900, 620), (250, 214, 92)); d = ImageDraw.Draw(p)
    d.rectangle((0, 0, 900, 26), fill=(196, 60, 44)); d.rectangle((0, 594, 900, 620), fill=(196, 60, 44))
    for x in range(0, 900, 14): d.line((x, 0, x, 26), fill=(170, 46, 34), width=3); d.line((x, 594, x, 620), fill=(170, 46, 34), width=3)
    d.text((44, 52), "PARLE-G 80G", font=font("Arial Bold", 60), fill=(150, 30, 26)); d.text((44, 124), "Glucose biscuits (SAMPLE PACKET)", font=font("Arial", 32), fill=(70, 40, 20))
    d.rounded_rectangle((44, 186, 856, 560), 14, fill=(255, 252, 240))
    small, dots = font("Arial", 29), font("Courier New Bold", 36)
    for i, (label, value) in enumerate([("Net weight:", "80 g"), ("MRP (incl. of all taxes):", "Rs 10.00"), ("Batch no:", "S12B"), ("PKD:", "30/06/26")]):
        d.text((72, 210 + i * 58), label, font=small, fill=(40, 34, 28)); d.text((470, 206 + i * 58), value, font=dots, fill=(24, 24, 40))
    d.text((72, 452), "BEST BEFORE SIX MONTHS FROM PACKAGING", font=font("Arial Bold", 32), fill=(40, 34, 28))
    d.text((72, 506), "Store in a cool and dry place.", font=small, fill=(90, 80, 70))
    lay(p, Image.new("RGB", (1080, 800), (92, 104, 100)), 3.2, (56, 62)).save("public/samples/packet.jpg", quality=86)


grain_bill(); packet()
