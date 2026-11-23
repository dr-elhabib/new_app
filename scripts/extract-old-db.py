import zipfile
import re
import json
import os

zip_path = "/home/dr-elhabib/Downloads/oriachad-bdd_2026-11-22_20-51-55_mysql_data_3Dobc.sql.zip"
out_dir = "/home/dr-elhabib/projects/abk-apps/newversion/apps/api/src/db/seeds/data"
os.makedirs(out_dir, exist_ok=True)

with zipfile.ZipFile(zip_path, "r") as z:
    with z.open(z.namelist()[0]) as f:
        content = f.read().decode("utf-8", errors="replace")

def parse_values(val_str):
    rows = []
    idx = 0
    n = len(val_str)
    while idx < n:
        while idx < n and val_str[idx] != "(":
            idx += 1
        if idx >= n:
            break
        idx += 1
        row = []
        cur = ""
        in_str = False
        str_quote = None
        escape = False
        while idx < n:
            ch = val_str[idx]
            if in_str:
                if escape:
                    cur += ch
                    escape = False
                elif ch == "\\":
                    escape = True
                elif ch == str_quote:
                    if idx + 1 < n and val_str[idx + 1] == str_quote:
                        cur += ch
                        idx += 1
                    else:
                        in_str = False
                else:
                    cur += ch
            else:
                if ch in ("\x27", "\x22"):
                    in_str = True
                    str_quote = ch
                elif ch == ",":
                    row.append(cur.strip())
                    cur = ""
                elif ch == ")":
                    row.append(cur.strip())
                    idx += 1
                    break
                else:
                    cur += ch
            idx += 1
        cleaned = []
        for x in row:
            if x.upper() == "NULL":
                cleaned.append(None)
            elif (x.startswith("\x27") and x.endswith("\x27")) or (x.startswith("\x22") and x.endswith("\x22")):
                cleaned.append(x[1:-1].replace("\\\x27", "\x27").replace("\\\"", "\"").replace("\\n", "\n").replace("\\r", "\r"))
            elif x.startswith("_binary"):
                cleaned.append(x)
            else:
                try:
                    cleaned.append(int(x))
                except:
                    cleaned.append(x)
        rows.append(cleaned)
    return rows

def get_table(name):
    m = re.search(r"INSERT INTO `" + name + r"` VALUES\s*(.*?);\n", content, re.DOTALL)
    return parse_values(m.group(1)) if m else []

# 1. Lookups
raw_tc_cats = get_table("tc_categories")
tc_categories = [
    {"id": r[0], "code": r[1], "nameEn": r[2], "nameAr": r[3]}
    for r in raw_tc_cats
]

raw_auds = get_table("audiences")
audiences = [
    {"id": r[0], "nameAr": r[1]}
    for r in raw_auds
]

raw_gos = get_table("general_objective")
general_objectives = [
    {"id": r[0], "contentAr": r[1]}
    for r in raw_gos
]

raw_oos = get_table("operate_objectives")
sub_objectives = [
    {"id": r[0], "contentAr": r[1], "objectiveId": r[4]}
    for r in raw_oos
]

raw_hts = get_table("human_tools")
human_tools = [
    {"id": r[0], "address": r[1], "firstName": r[2], "lastName": r[5]}
    for r in raw_hts
]

raw_otcs = get_table("officiel_text_category")
official_text_categories = [
    {"id": r[0], "nameAr": r[1]}
    for r in raw_otcs
]

raw_ots = get_table("official_txt")
official_texts = [
    {"id": r[0], "date": str(r[1]), "categoryId": r[2], "number": str(r[3]), "titleAr": r[4]}
    for r in raw_ots
]

# Write card-lookups.data.ts
with open(os.path.join(out_dir, "card-lookups.data.ts"), "w", encoding="utf-8") as f:
    f.write("// Auto-generated from old database dump\n")
    f.write("export const OLD_TC_CATEGORIES = " + json.dumps(tc_categories, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_AUDIENCES = " + json.dumps(audiences, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_GENERAL_OBJECTIVES = " + json.dumps(general_objectives, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_SUB_OBJECTIVES = " + json.dumps(sub_objectives, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_HUMAN_TOOLS = " + json.dumps(human_tools, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_OFFICIAL_TEXT_CATEGORIES = " + json.dumps(official_text_categories, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_OFFICIAL_TEXTS = " + json.dumps(official_texts, ensure_ascii=False, indent=2) + " as const;\n")

# 2. Diagnoses and resources
raw_scs = get_table("shed_category")
shed_categories = {r[0]: {"id": r[0], "code": r[1], "name": r[2]} for r in raw_scs}

raw_ss = get_table("shed_settings")
diagnoses = []
for r in raw_ss:
    cat_id = r[3]
    cat_name = shed_categories[cat_id]["name"] if cat_id in shed_categories else "عام"
    group_name = r[1]
    ref = r[6]
    syn = r[7]
    desc = group_name if group_name else (f"[{ref}]" if ref else None)
    diagnoses.append({
        "id": r[0],
        "categoryAr": cat_name,
        "titleAr": syn if syn else (group_name or ref or "تشخيص"),
        "descriptionAr": desc,
        "version": 1
    })

raw_ds = get_table("directions_shed")
direction_sheds = [{"id": r[0], "nameAr": r[1]} for r in raw_ds]

raw_rps = get_table("required_procedures")
required_procedures = [{"id": r[0], "nameAr": r[1]} for r in raw_rps]

raw_sst = get_table("support_student")
support_students = [
    {
        "id": r[0],
        "fileName": r[1].split("/")[-1] if r[1] else None,
        "url": r[1],
        "fileType": "PNG" if "png" in str(r[2]).lower() else ("JPEG" if "jp" in str(r[2]).lower() else "PDF"),
        "nameAr": r[3],
        "isPublished": True
    }
    for r in raw_sst
]

raw_sco = get_table("support_counselor")
support_counselors = [
    {
        "id": r[0],
        "fileName": r[1].split("/")[-1] if r[1] else None,
        "url": r[1],
        "fileType": "PNG" if "png" in str(r[2]).lower() else ("JPEG" if "jp" in str(r[2]).lower() else "PDF"),
        "nameAr": r[3],
        "isPublished": True
    }
    for r in raw_sco
]

diag_dir_sheds = [{"diagnosisId": r[0], "directionShedId": r[1]} for r in get_table("shed_setting_directions_shed")]
diag_req_procs = [{"diagnosisId": r[0], "requiredProcedureId": r[1]} for r in get_table("shed_setting_required_procedures")]
diag_sup_stus = [{"diagnosisId": r[0], "supportStudentId": r[1]} for r in get_table("shed_setting_support_student")]
diag_sup_cous = [{"diagnosisId": r[0], "supportCounselorId": r[1]} for r in get_table("shed_setting_support_counselor")]

with open(os.path.join(out_dir, "diagnosis-resources.data.ts"), "w", encoding="utf-8") as f:
    f.write("// Auto-generated from old database dump\n")
    f.write("export const OLD_DIAGNOSES = " + json.dumps(diagnoses, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_DIRECTION_SHEDS = " + json.dumps(direction_sheds, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REQUIRED_PROCEDURES = " + json.dumps(required_procedures, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_SUPPORT_STUDENTS = " + json.dumps(support_students, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_SUPPORT_COUNSELORS = " + json.dumps(support_counselors, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_DIAGNOSIS_DIRECTION_SHEDS = " + json.dumps(diag_dir_sheds, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_DIAGNOSIS_REQUIRED_PROCEDURES = " + json.dumps(diag_req_procs, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_DIAGNOSIS_SUPPORT_STUDENTS = " + json.dumps(diag_sup_stus, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_DIAGNOSIS_SUPPORT_COUNSELORS = " + json.dumps(diag_sup_cous, ensure_ascii=False, indent=2) + " as const;\n")

# 3. Reference cards
def map_aud(te):
    te = (te or "").lower()
    if "mid" in te or "cem" in te: return "MIDDLE"
    if "sec" in te or "lyc" in te: return "SECONDARY"
    if "pri" in te: return "PRIMARY"
    return "ALL"

def map_time(tt):
    tt = (tt or "").lower()
    if "perm" in tt: return "PERMANENT"
    if "order" in tt: return "ON_ORDER"
    return "TEMPORARY"

tc_cat_map = {c["id"]: c["code"] for c in tc_categories}

raw_atcs = get_table("admin_technical_cards")
reference_cards = []
for r in raw_atcs:
    cat_id = r[8]
    cat_code = tc_cat_map.get(cat_id, "GENERAL")
    time_type = map_time(r[14])
    is_perm = (time_type == "PERMANENT")
    reference_cards.append({
        "id": r[0],
        "code": r[5],
        "titleAr": r[15],
        "category": cat_code,
        "categoryId": cat_id,
        "audience": map_aud(r[16]),
        "timeType": time_type,
        "isPermanent": is_perm,
        "materielToots": r[10],
        "feedback": r[7],
        "image": r[9],
        "runMonth": r[12],
        "runWeek": r[13],
        "version": 1,
        "publishedVersion": 1,
        "changelog": []
    })

ref_card_auds = [{"referenceCardId": r[0], "audienceId": r[1]} for r in get_table("admin_tc_audiences")]
ref_card_objs = [{"referenceCardId": r[0], "objectiveId": r[1]} for r in get_table("admin_tc_general_objectives")]
ref_card_hts = [{"referenceCardId": r[0], "humanToolId": r[1]} for r in get_table("admin_tc_human_tools")]
ref_card_ots = [{"referenceCardId": r[0], "officialTextId": r[1]} for r in get_table("admin_tc_official_txts")]

raw_actions = {r[0]: r for r in get_table("actions")}
raw_atc_actions = get_table("admin_tc_actions")
ref_card_steps = []
for r in raw_atc_actions:
    card_id = r[0]
    act_id = r[1]
    act = raw_actions.get(act_id)
    if act:
        ref_card_steps.append({
            "referenceCardId": card_id,
            "position": 1,
            "titleAr": act[6] or act[1],
            "kind": "SCRIPT",
            "target": "PAST_SCHOOLING",
            "dependsOnPositions": []
        })

with open(os.path.join(out_dir, "reference-cards.data.ts"), "w", encoding="utf-8") as f:
    f.write("// Auto-generated from old database dump\n")
    f.write("export const OLD_REFERENCE_CARDS = " + json.dumps(reference_cards, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REFERENCE_CARD_STEPS = " + json.dumps(ref_card_steps, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REFERENCE_CARD_AUDIENCES = " + json.dumps(ref_card_auds, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REFERENCE_CARD_OBJECTIVES = " + json.dumps(ref_card_objs, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REFERENCE_CARD_HUMAN_TOOLS = " + json.dumps(ref_card_hts, ensure_ascii=False, indent=2) + " as const;\n\n")
    f.write("export const OLD_REFERENCE_CARD_OFFICIAL_TEXTS = " + json.dumps(ref_card_ots, ensure_ascii=False, indent=2) + " as const;\n")

print("Successfully generated all seed data files in", out_dir)
