"""Extract supported nutrients from the official USDA Foundation Foods CSV zip.

Usage: python3 scripts/build-usda-catalog.py /path/to/official.zip
Source: https://fdc.nal.usda.gov/download-datasets/
No API key or third-party Python dependencies required.
"""
import csv
import io
import json
import math
import sys
import zipfile
from pathlib import Path

MAPPING = {1008: 'calories', 1003: 'protein', 1005: 'carbs', 1004: 'fat',
           1079: 'fiber', 2000: 'sugar', 1258: 'saturatedFat', 1093: 'sodium',
           1092: 'potassium', 1087: 'calcium', 1089: 'iron', 1090: 'magnesium',
           1095: 'zinc', 1091: 'phosphorus', 1103: 'selenium', 1106: 'vitaminA',
           1162: 'vitaminC', 1114: 'vitaminD', 1109: 'vitaminE', 1185: 'vitaminK',
           1165: 'b1', 1166: 'b2', 1167: 'b3', 1175: 'b6', 1178: 'b12', 1190: 'folate'}

archive = zipfile.ZipFile(sys.argv[1])


def rows(filename):
    path = next(n for n in archive.namelist() if n.endswith('/' + filename))
    return csv.DictReader(io.TextIOWrapper(archive.open(path), encoding='utf-8-sig'))


foods = {f['fdc_id']: f for f in rows('food.csv') if f['data_type'] == 'foundation_food'}
nutrients = {key: {} for key in foods}
energy = {}
for n in rows('food_nutrient.csv'):
    if n['fdc_id'] not in foods or not n['amount']:
        continue
    nutrient_id = int(n['nutrient_id'])
    amount = float(n['amount'])
    if not math.isfinite(amount) or amount < 0:
        continue
    if nutrient_id in MAPPING:
        nutrients[n['fdc_id']][MAPPING[nutrient_id]] = amount
    if nutrient_id in [2047, 2048]:
        energy.setdefault(n['fdc_id'], {})[nutrient_id] = amount

catalog = []
for key, f in foods.items():
    values = nutrients[key]
    # Retain reported energy, preferring specific Atwater factors to general ones.
    if key in energy:
        values['calories'] = energy[key].get(2048, energy[key].get(2047))
    if not values:
        continue
    catalog.append({'id': 'usda-' + key, 'name': f['description'],
                    'brand': 'USDA · Foundation Foods', 'basis': 100, 'unit': 'g',
                    'servingLabel': 'serving', 'nutrients': values, 'source': 'usda',
                    'sourceUrl': f'https://fdc.nal.usda.gov/food-details/{key}/nutrients',
                    'sourceNote': 'USDA Foundation Foods, April 2026 release. Per 100 g edible portion. Choose the correct raw/cooked food. Missing fields are not inferred.',
                    'favorite': False, 'updatedAt': 0})
catalog.sort(key=lambda f: f['name'].lower())
output = Path(__file__).resolve().parents[1] / 'src' / 'data' / 'usda-foundation.json'
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')) + '\n')
print(f'Wrote {len(catalog)} Foundation Foods ({output.stat().st_size:,} bytes).')
