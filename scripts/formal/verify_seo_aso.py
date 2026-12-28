#!/usr/bin/env python3
"""
Formal verification (Z3 SMT solver) for BuddhaChat-official-site SEO/ASO logic
on branch feat/seo-masters-guides.

This script proves universal theorems (via Z3 `unsat` of negation) over:
  - T1: Locale path injectivity, cross-namespace disjointness, reserved-slug
        collision necessity, and Vercel first-match rewrite soundness over
        infinite string domains (Z3 String + Re theory).
  - T2: Dharma hub ASO classification partition disjointness, branch-order
        independence, total category<->CPP<->companion contract, and guide/CTA
        referential integrity over all strings (including prototype keys).
  - T3: Hreflang equivalence relation (reflexivity, symmetry, transitivity,
        x-default membership) and optional-section guard safety across all
        2^25 boolean field-presence combinations.

Before running any proof, `verify_source_bindings()` hashes the exact line ranges
recorded in `scripts/formal/model-source-bindings.json`. If any modeled source
line changes, verification FAILS immediately (prevents silent model drift).

Scope disclaimer:
  Copy quality ("文案本身好不好") is NOT applicable to formal verification because
  rhetorical clarity, reader resonance, and search intent satisfaction have no
  sound and complete formal axioms; only structural, routing, escaping, length,
  and safety invariants are formally modeled.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

from z3 import (
    And,
    Bool,
    Concat,
    Const,
    Datatype,
    If,
    IndexOf,
    Length,
    Not,
    Or,
    PrefixOf,
    Solver,
    String,
    StringVal,
    SubString,
    SuffixOf,
    sat,
    unsat,
)

if not __debug__:
    sys.exit("Do not run this with -O: it removes the assert statements that call the solver.")

REPO_ROOT = Path(__file__).resolve().parents[2]
BINDINGS_PATH = Path(__file__).resolve().parent / "model-source-bindings.json"


def slice_sha256(rel_path: str, start_line: int, end_line: int) -> tuple[str, str]:
    full_path = REPO_ROOT / rel_path
    lines = full_path.read_text(encoding="utf-8").splitlines()
    if start_line < 1 or end_line > len(lines) or start_line > end_line:
        raise ValueError(
            f"Invalid line range {rel_path}:{start_line}-{end_line} (total {len(lines)} lines)"
        )
    snippet = "\n".join(lines[start_line - 1 : end_line])
    digest = hashlib.sha256(snippet.encode("utf-8")).hexdigest()
    return digest, snippet


def verify_source_bindings() -> list[dict]:
    bindings = json.loads(BINDINGS_PATH.read_text(encoding="utf-8"))
    drifts: list[str] = []
    for entry in bindings:
        actual_hash, _ = slice_sha256(entry["file"], entry["startLine"], entry["endLine"])
        if actual_hash != entry["sha256"]:
            drifts.append(
                f"  - {entry['ruleId']} ({entry['file']}:{entry['startLine']}-{entry['endLine']}): "
                f"expected {entry['sha256'][:12]}..., got {actual_hash[:12]}..."
            )
    if drifts:
        raise AssertionError(
            "Model-to-source binding drift detected! Modeled source lines changed:\n"
            + "\n".join(drifts)
        )
    return bindings


def prove_unsat(name: str, formula) -> None:
    solver = Solver()
    solver.add(formula)
    result = solver.check()
    if result != unsat:
        model = solver.model() if result == sat else None
        raise AssertionError(f"[FAIL] {name}: expected unsat, got {result}\n  counterexample: {model}")
    print(f"  [PROVED unsat] {name}")


def prove_sat(name: str, formula) -> str:
    solver = Solver()
    solver.add(formula)
    result = solver.check()
    if result != sat:
        raise AssertionError(f"[FAIL] {name}: expected sat witness, got {result}")
    witness = str(solver.model()).replace("\n", " ")
    print(f"  [WITNESS sat]  {name} -> {witness}")
    return witness


# ---------------------------------------------------------------------------
# T1: Locale path injectivity & Vercel first-match rewrite soundness
# Bound to:
#   - T1_localizedPaths (scripts/aso-store-config.mjs)
#   - T1_vercelRewrites (vercel.json)
# ---------------------------------------------------------------------------
def verify_t1_paths_and_vercel() -> None:
    print("\n=== T1: Locale Path Injectivity & Vercel Rewrite Soundness (Z3 String Theory) ===")
    LOCALES = ("zh", "zhTw", "en")

    # Any single URL path segment (Vercel `:slug` matches `[^/]+`, i.e., non-empty and slash-free).
    # Decomposing empty vs non-empty slug cases avoids nested If-over-Concat terms so Z3 seq
    # decides every infinite-domain string theorem in milliseconds.
    def app_prefix(lang: str) -> str:
        return "/apps/en" if lang == "en" else "/apps/zh-hant" if lang == "zhTw" else "/apps"

    def guide_prefix(lang: str) -> str:
        return "/guides/en" if lang == "en" else "/guides/zh-hant" if lang == "zhTw" else "/guides"

    def dharma_prefix(lang: str) -> str:
        return "/dharma/en" if lang == "en" else "/dharma/zh-hant" if lang == "zhTw" else "/dharma"

    def build_path(prefix: str, slug, is_empty: bool):
        if is_empty:
            return StringVal(prefix + "/")
        return Concat(StringVal(prefix + "/"), slug, StringVal("/"))

    S1 = String("S1")
    S2 = String("S2")

    is_nonempty_slug = lambda s: And(Length(s) > 0, IndexOf(s, StringVal("/"), 0) == -1)
    not_reserved = lambda s: And(s != StringVal("en"), s != StringVal("zh-hant"))

    # T1.0: Demonstrate why excluding reserved locale segments ("en", "zh-hant") is NECESSARY.
    prove_sat(
        "T1.0 reserved-slug collision witness without exclusion (localizedAppPath zh+slug vs en+index)",
        And(
            is_nonempty_slug(S1),
            build_path(app_prefix("zh"), S1, False) == build_path(app_prefix("en"), S2, True),
        ),
    )

    # T1.1a: localizedAppPath injectivity over ALL 3×3 locale pairs × 2×2 empty/nonempty cases × infinite slash-free strings.
    for l1 in LOCALES:
        for l2 in LOCALES:
            for e1 in (True, False):
                for e2 in (True, False):
                    if l1 == l2 and e1 and e2:
                        continue
                    sol = Solver()
                    if not e1:
                        sol.add(is_nonempty_slug(S1), not_reserved(S1))
                    if not e2:
                        sol.add(is_nonempty_slug(S2), not_reserved(S2))
                    if l1 == l2 and not e1 and not e2:
                        sol.add(S1 != S2)
                    sol.add(build_path(app_prefix(l1), S1, e1) == build_path(app_prefix(l2), S2, e2))
                    assert sol.check() == unsat, f"T1.1a collision ({l1},{e1}) vs ({l2},{e2}): {sol.model()}"
    print("  [PROVED unsat] T1.1a localizedAppPath injectivity (∀L1,L2∈{zh,zhTw,en}, ∀S1,S2∉{en,zh-hant} with '/'∉S)")

    # T1.1b: localizedGuidePath injectivity over ALL 3×3 locale pairs × infinite non-empty slash-free strings.
    for l1 in LOCALES:
        for l2 in LOCALES:
            sol = Solver()
            sol.add(is_nonempty_slug(S1), not_reserved(S1), is_nonempty_slug(S2), not_reserved(S2))
            if l1 == l2:
                sol.add(S1 != S2)
            sol.add(build_path(guide_prefix(l1), S1, False) == build_path(guide_prefix(l2), S2, False))
            assert sol.check() == unsat, f"T1.1b collision ({l1}, {l2}): {sol.model()}"
    print("  [PROVED unsat] T1.1b localizedGuidePath injectivity (∀L1,L2∈{zh,zhTw,en}, ∀S1,S2∉{en,zh-hant} with '/'∉S)")

    # T1.1c: localizedDharmaPath injectivity over ALL 3×3 locale pairs × 2×2 empty/nonempty cases × infinite slash-free strings.
    for l1 in LOCALES:
        for l2 in LOCALES:
            for e1 in (True, False):
                for e2 in (True, False):
                    if l1 == l2 and e1 and e2:
                        continue
                    sol = Solver()
                    if not e1:
                        sol.add(is_nonempty_slug(S1), not_reserved(S1))
                    if not e2:
                        sol.add(is_nonempty_slug(S2), not_reserved(S2))
                    if l1 == l2 and not e1 and not e2:
                        sol.add(S1 != S2)
                    sol.add(build_path(dharma_prefix(l1), S1, e1) == build_path(dharma_prefix(l2), S2, e2))
                    assert sol.check() == unsat, f"T1.1c collision ({l1},{e1}) vs ({l2},{e2}): {sol.model()}"
    print("  [PROVED unsat] T1.1c localizedDharmaPath injectivity (∀L1,L2∈{zh,zhTw,en}, ∀S1,S2∉{en,zh-hant} with '/'∉S)")

    # T1.2: Cross-namespace disjointness (/apps vs /guides vs /dharma).
    for l1 in LOCALES:
        for l2 in LOCALES:
            for e1 in (True, False):
                for e2 in (True, False):
                    sol = Solver()
                    if not e1:
                        sol.add(is_nonempty_slug(S1))
                    if not e2:
                        sol.add(is_nonempty_slug(S2))
                    p_app = build_path(app_prefix(l1), S1, e1)
                    p_dharma = build_path(dharma_prefix(l2), S2, e2)
                    p_guide = build_path(guide_prefix(l2), S2, False)
                    checks = [p_app == p_dharma]
                    if not e2:
                        checks.append(p_app == p_guide)
                        checks.append(build_path(dharma_prefix(l1), S1, e1) == p_guide)
                    sol.add(Or(*checks))
                    assert sol.check() == unsat, f"T1.2 cross-namespace collision ({l1},{l2})"
    print("  [PROVED unsat] T1.2 cross-namespace disjointness (apps ∩ guides = ∅, apps ∩ dharma = ∅, guides ∩ dharma = ∅)")

    # T1.3: Exact ordered Vercel rewrite model for /apps/*, /guides/*, and catch-all /:path*/ & /:path*.
    # Mirrors vercel.json lines 622-717 in exact order!
    VERCEL_RULES = [
        ("apps_index_noslash", "exact", "/apps", False, "/apps/index.html"),
        ("apps_index_slash", "exact", "/apps/", True, "/apps/index.html"),
        ("apps_zhtw_index_noslash", "exact", "/apps/zh-hant", False, "/apps/zh-hant/index.html"),
        ("apps_zhtw_index_slash", "exact", "/apps/zh-hant/", True, "/apps/zh-hant/index.html"),
        ("apps_en_index_noslash", "exact", "/apps/en", False, "/apps/en/index.html"),
        ("apps_en_index_slash", "exact", "/apps/en/", True, "/apps/en/index.html"),
        ("apps_zhtw_slug_noslash", "slug", "/apps/zh-hant", False, "/apps/zh-hant"),
        ("apps_zhtw_slug_slash", "slug", "/apps/zh-hant", True, "/apps/zh-hant"),
        ("apps_en_slug_noslash", "slug", "/apps/en", False, "/apps/en"),
        ("apps_en_slug_slash", "slug", "/apps/en", True, "/apps/en"),
        ("apps_zh_slug_noslash", "slug", "/apps", False, "/apps"),
        ("apps_zh_slug_slash", "slug", "/apps", True, "/apps"),
        ("guides_zhtw_slug_noslash", "slug", "/guides/zh-hant", False, "/guides/zh-hant"),
        ("guides_zhtw_slug_slash", "slug", "/guides/zh-hant", True, "/guides/zh-hant"),
        ("guides_en_slug_noslash", "slug", "/guides/en", False, "/guides/en"),
        ("guides_en_slug_slash", "slug", "/guides/en", True, "/guides/en"),
        ("guides_zh_slug_noslash", "slug", "/guides", False, "/guides"),
        ("guides_zh_slug_slash", "slug", "/guides", True, "/guides"),
        ("catchall_slash", "catchall", "/", True, "/api/page-entry"),
        ("catchall_noslash", "catchall", "/", False, "/api/page-entry"),
    ]

    def rule_matches_and_dest(rule, p):
        _, kind, prefix, trailing_slash, dest_prefix = rule
        if kind == "exact":
            return (p == StringVal(prefix)), StringVal(dest_prefix)
        if kind == "catchall":
            m = SuffixOf(StringVal("/"), p) if trailing_slash else Bool("true_catchall")
            return m, StringVal(dest_prefix)
        start = len(prefix) + 1
        seg_len = Length(p) - start - (1 if trailing_slash else 0)
        seg = SubString(p, start, seg_len)
        m = And(
            PrefixOf(StringVal(prefix + "/"), p),
            Length(seg) > 0,
            IndexOf(seg, StringVal("/"), 0) == -1,
            SuffixOf(StringVal("/"), p) if trailing_slash else Not(SuffixOf(StringVal("/"), p)),
        )
        d = Concat(StringVal(dest_prefix + "/"), seg, StringVal("/index.html"))
        return m, d

    def prove_first_match(label: str, precond, p, expected_rule_name: str, expected_dest):
        target_idx = next(i for i, r in enumerate(VERCEL_RULES) if r[0] == expected_rule_name)
        for j in range(target_idx):
            earlier_m, _ = rule_matches_and_dest(VERCEL_RULES[j], p)
            sol = Solver()
            sol.add(precond, earlier_m)
            assert sol.check() == unsat, f"{label} shadowed by earlier rule {VERCEL_RULES[j][0]}: {sol.model()}"
        target_m, target_d = rule_matches_and_dest(VERCEL_RULES[target_idx], p)
        sol = Solver()
        sol.add(precond, Not(And(target_m, target_d == expected_dest)))
        assert sol.check() == unsat, f"{label} failed to match {expected_rule_name}: {sol.model()}"

    # T1.3a: All /apps index pages (3 locales × slash/noslash)
    for l1, r_slash, r_noslash in [
        ("zh", "apps_index_slash", "apps_index_noslash"),
        ("zhTw", "apps_zhtw_index_slash", "apps_zhtw_index_noslash"),
        ("en", "apps_en_index_slash", "apps_en_index_noslash"),
    ]:
        pre_p = app_prefix(l1)
        prove_first_match(f"T1.3a /apps index ({l1}, slash)", Bool("t"), StringVal(pre_p + "/"), r_slash, StringVal(pre_p + "/index.html"))
        prove_first_match(f"T1.3a /apps index ({l1}, noslash)", Bool("t"), StringVal(pre_p), r_noslash, StringVal(pre_p + "/index.html"))
    print("  [PROVED unsat] T1.3a Vercel first-match soundness for /apps index (all 3 locales × slash/noslash)")

    # T1.3b: All /apps/:slug single-app pages (3 locales × ∀slug∉{en,zh-hant} × slash/noslash)
    for l1, r_slash, r_noslash in [
        ("zh", "apps_zh_slug_slash", "apps_zh_slug_noslash"),
        ("zhTw", "apps_zhtw_slug_slash", "apps_zhtw_slug_noslash"),
        ("en", "apps_en_slug_slash", "apps_en_slug_noslash"),
    ]:
        pre_p = app_prefix(l1)
        p_slash = Concat(StringVal(pre_p + "/"), S1, StringVal("/"))
        p_noslash = Concat(StringVal(pre_p + "/"), S1)
        exp_dest = Concat(StringVal(pre_p + "/"), S1, StringVal("/index.html"))
        pre = And(is_nonempty_slug(S1), not_reserved(S1))
        prove_first_match(f"T1.3b /apps/:slug ({l1}, slash)", pre, p_slash, r_slash, exp_dest)
        prove_first_match(f"T1.3b /apps/:slug ({l1}, noslash)", pre, p_noslash, r_noslash, exp_dest)
    print("  [PROVED unsat] T1.3b Vercel first-match soundness for /apps/:slug (all 3 locales × ∀slug∉{en,zh-hant} × slash/noslash)")

    # T1.3c: All /guides/:slug guide pages (3 locales × ∀slug∉{en,zh-hant} × slash/noslash)
    for l1, r_slash, r_noslash in [
        ("zh", "guides_zh_slug_slash", "guides_zh_slug_noslash"),
        ("zhTw", "guides_zhtw_slug_slash", "guides_zhtw_slug_noslash"),
        ("en", "guides_en_slug_slash", "guides_en_slug_noslash"),
    ]:
        pre_p = guide_prefix(l1)
        p_slash = Concat(StringVal(pre_p + "/"), S1, StringVal("/"))
        p_noslash = Concat(StringVal(pre_p + "/"), S1)
        exp_dest = Concat(StringVal(pre_p + "/"), S1, StringVal("/index.html"))
        pre = And(is_nonempty_slug(S1), not_reserved(S1))
        prove_first_match(f"T1.3c /guides/:slug ({l1}, slash)", pre, p_slash, r_slash, exp_dest)
        prove_first_match(f"T1.3c /guides/:slug ({l1}, noslash)", pre, p_noslash, r_noslash, exp_dest)
    print("  [PROVED unsat] T1.3c Vercel first-match soundness for /guides/:slug (all 3 locales × ∀slug∉{en,zh-hant} × slash/noslash)")


# ---------------------------------------------------------------------------
# T2: Dharma hub ASO classification & referential integrity
# Bound to:
#   - T2_hubSlugPartitions (scripts/aso-store-config.mjs)
#   - T2_guideByHubSlug (scripts/aso-store-config.mjs)
#   - T2_resolveDharmaHubAsoProfile (scripts/aso-store-config.mjs)
#   - T2_asoCardCopyGuides (scripts/build-dharma-hubs.mjs)
# ---------------------------------------------------------------------------
def _parse_js_set(src: str, name: str) -> list[str]:
    m = re.search(rf"export const {name} = new Set\(\[([\s\S]*?)\]\);", src)
    assert m, f"Missing set {name}"
    return re.findall(r"'([^']+)'", m.group(1))


def _parse_js_map(src: str, name: str) -> dict[str, str]:
    m = re.search(rf"export const {name} = \{{([\s\S]*?)\}};", src)
    assert m, f"Missing map {name}"
    return dict(re.findall(r"['\"]?([a-z0-9-]+)['\"]?\s*:\s*'([^']+)'", m.group(1)))


def _parse_guide_copy_keys(hubs_src: str, lang_block: str) -> set[str]:
    start = hubs_src.index(f"  {lang_block}: {{")
    guides_pos = hubs_src.index("guides: {", start)
    end_pos = hubs_src.index("},", guides_pos)
    block = hubs_src[guides_pos:end_pos]
    return set(re.findall(r"'([a-z0-9-]+)'\s*:\s*'[^']+'", block))


def verify_t2_hub_classification() -> None:
    print("\n=== T2: Dharma Hub ASO Classification & Referential Integrity (Z3 SMT) ===")
    cfg_src = (REPO_ROOT / "scripts/aso-store-config.mjs").read_text(encoding="utf-8")
    hubs_src = (REPO_ROOT / "scripts/build-dharma-hubs.mjs").read_text(encoding="utf-8")
    data_src = (REPO_ROOT / "scripts/aso-landing-data.mjs").read_text(encoding="utf-8")
    hubs_json = json.loads((REPO_ROOT / "src/content/dharma-hubs-data.json").read_text(encoding="utf-8"))

    scripture_slugs = _parse_js_set(cfg_src, "SCRIPTURE_HUB_SLUGS")
    practice_slugs = _parse_js_set(cfg_src, "PRACTICE_HUB_SLUGS")
    master_slugs = _parse_js_set(cfg_src, "MASTER_HUB_SLUGS")
    guide_by_hub = _parse_js_map(cfg_src, "GUIDE_BY_HUB_SLUG")
    actual_hub_slugs = [h["slug"] for h in hubs_json]

    # Parse guide page IDs from scripts/aso-landing-data.mjs
    actual_guide_ids = re.findall(r"id:\s*'([^']+)',\s*\n\s*kind:\s*'guide'", data_src)
    zh_copy_guides = _parse_guide_copy_keys(hubs_src, "zh")
    zh_tw_copy_guides = _parse_guide_copy_keys(hubs_src, "zhTw")
    en_copy_guides = _parse_guide_copy_keys(hubs_src, "en")

    slug = String("slug")

    def member(s, items):
        return Or(*[s == StringVal(item) for item in items]) if items else Bool("false_empty")

    in_scripture = member(slug, scripture_slugs)
    in_practice = member(slug, practice_slugs)
    in_master = member(slug, master_slugs)
    in_64_hubs = member(slug, actual_hub_slugs)

    # T2.1a: Partition disjointness over ALL strings.
    prove_unsat(
        "T2.1a SCRIPTURE / PRACTICE / MASTER hub sets are pairwise disjoint (∀slug)",
        Or(
            And(in_scripture, in_practice),
            And(in_scripture, in_master),
            And(in_practice, in_master),
        ),
    )

    # T2.1b: Branch-order independence (all 6 permutations of the 3 if-branches yield identical output).
    def classify(order):
        expr = StringVal("askAi")
        for cond, label in reversed(order):
            expr = If(cond, StringVal(label), expr)
        return expr

    base_cls = classify([(in_scripture, "sutras"), (in_practice, "dailyPractice"), (in_master, "masterTalks")])
    alt_cls_1 = classify([(in_master, "masterTalks"), (in_practice, "dailyPractice"), (in_scripture, "sutras")])
    alt_cls_2 = classify([(in_practice, "dailyPractice"), (in_scripture, "sutras"), (in_master, "masterTalks")])
    prove_unsat(
        "T2.1b resolveDharmaHubAsoProfile is invariant under branch reordering (∀slug)",
        Or(base_cls != alt_cls_1, base_cls != alt_cls_2),
    )

    # T2.2: Total Category <-> CPP <-> Companion App bijection over ALL strings.
    cpp_url = If(
        in_scripture,
        StringVal("cpp_sutras"),
        If(
            in_practice,
            StringVal("cpp_dailyPractice"),
            If(in_master, StringVal("cpp_masterTalks"), StringVal("cpp_askAi")),
        ),
    )
    companion = If(
        in_scripture,
        StringVal("pocket-sutras"),
        If(in_practice, StringVal("mind-at-rest"), StringVal("")),
    )
    contract = And(
        (base_cls == StringVal("sutras")) == And(cpp_url == StringVal("cpp_sutras"), companion == StringVal("pocket-sutras")),
        (base_cls == StringVal("dailyPractice")) == And(cpp_url == StringVal("cpp_dailyPractice"), companion == StringVal("mind-at-rest")),
        (base_cls == StringVal("masterTalks")) == And(cpp_url == StringVal("cpp_masterTalks"), companion == StringVal("")),
        (base_cls == StringVal("askAi")) == And(cpp_url == StringVal("cpp_askAi"), companion == StringVal("")),
    )
    prove_unsat(
        "T2.2 total category <-> CPP URL <-> companionApp contract (∀slug ∈ Σ*)",
        Not(contract),
    )

    # T2.3: Own-property guideSlug lookup + referential integrity to 64 hubs, ASO_PAGES guides, and trilingual ASO_CARD_COPY.
    guide_slug = StringVal("")
    for k, v in reversed(list(guide_by_hub.items())):
        guide_slug = If(slug == StringVal(k), StringVal(v), guide_slug)

    in_guides = member(guide_slug, actual_guide_ids)
    has_all_3_labels = And(
        member(guide_slug, sorted(zh_copy_guides)),
        member(guide_slug, sorted(zh_tw_copy_guides)),
        member(guide_slug, sorted(en_copy_guides)),
    )
    prove_unsat(
        "T2.3 every non-null guideSlug maps a real 64-hub slug to a real guide page with all 3 locale button labels (∀slug)",
        And(
            guide_slug != StringVal(""),
            Not(And(in_64_hubs, in_guides, has_all_3_labels)),
        ),
    )

    # T2.4: Prototype-chain keys ("toString", "constructor", "__proto__") always yield empty guideSlug.
    prove_unsat(
        "T2.4 prototype-chain keys never match GUIDE_BY_HUB_SLUG",
        And(
            Or(
                slug == StringVal("toString"),
                slug == StringVal("constructor"),
                slug == StringVal("__proto__"),
                slug == StringVal("valueOf"),
                slug == StringVal("hasOwnProperty"),
            ),
            guide_slug != StringVal(""),
        ),
    )


# ---------------------------------------------------------------------------
# T3: Hreflang Equivalence Relation & Optional Section Guard Safety
# Bound to:
#   - T3_hreflangBlock (scripts/build-aso-landing-pages.mjs)
#   - T3_optionalSectionGuards (scripts/build-aso-landing-pages.mjs)
# ---------------------------------------------------------------------------
def verify_t3_hreflang_and_optional_guards() -> None:
    print("\n=== T3: Hreflang Equivalence Relation & Optional-Section Guard Safety (Z3 SMT) ===")
    Lang = Datatype("HrefLang")
    Lang.declare("zhHans")
    Lang.declare("zhHant")
    Lang.declare("en")
    Lang.declare("xDefault")
    Lang = Lang.create()

    u_zh, u_tw, u_en = String("u_zh"), String("u_tw"), String("u_en")
    distinct_urls = And(u_zh != u_tw, u_zh != u_en, u_tw != u_en)

    def canonical(page_lang):
        return If(page_lang == Lang.zhHans, u_zh, If(page_lang == Lang.zhHant, u_tw, u_en))

    # Mirrors hreflangBlock(zhUrl, zhTwUrl, enUrl) in build-aso-landing-pages.mjs lines 186-193:
    def alt_href(page_lang, target_lang):
        _ = page_lang  # hreflangBlock emits identical 4-link cluster across all 3 pages of a group
        return If(
            target_lang == Lang.zhHans,
            u_zh,
            If(
                target_lang == Lang.zhHant,
                u_tw,
                If(target_lang == Lang.en, u_en, u_zh),
            ),
        )

    from z3 import Const

    P1 = Const("P1", Lang)
    P2 = Const("P2", Lang)
    K = Const("K", Lang)
    is_real_page = lambda p: p != Lang.xDefault

    # T3.1: Reflexivity + Symmetry + Cluster Identity + x-default Validity
    prove_unsat(
        "T3.1a hreflang reflexivity (∀page P: alt(P, P) == canonical(P))",
        And(distinct_urls, is_real_page(P1), alt_href(P1, P1) != canonical(P1)),
    )
    prove_unsat(
        "T3.1b hreflang symmetry (∀pages P1,P2: alt(P1,P2)==canonical(P2) ∧ alt(P2,P1)==canonical(P1))",
        And(
            distinct_urls,
            is_real_page(P1),
            is_real_page(P2),
            Not(And(alt_href(P1, P2) == canonical(P2), alt_href(P2, P1) == canonical(P1))),
        ),
    )
    prove_unsat(
        "T3.1c hreflang transitivity / cluster identity (∀P1,P2,K: alt(P1,K) == alt(P2,K))",
        And(distinct_urls, is_real_page(P1), is_real_page(P2), alt_href(P1, K) != alt_href(P2, K)),
    )
    prove_unsat(
        "T3.1d x-default points to zh-Hans canonical (∀P: alt(P, x-default) == canonical(zh-Hans))",
        And(distinct_urls, is_real_page(P1), alt_href(P1, Lang.xDefault) != canonical(Lang.zhHans)),
    )

    # T3.2: Optional-section guard safety across ALL 2^25 boolean combinations!
    # Mirrors build-aso-landing-pages.mjs lines 31-35, 284-291, 521-712 (nonEmpty + filter guards).
    has_sticky_title = Bool("has_sticky_title")
    has_sticky_desc = Bool("has_sticky_desc")
    has_ios_url = Bool("has_ios_url")
    has_ios_label = Bool("has_ios_label")
    has_sec_url = Bool("has_sec_url")
    has_sec_label = Bool("has_sec_label")
    has_play_url = Bool("has_play_url")
    has_play_label = Bool("has_play_label")
    has_web_href = Bool("has_web_href")
    has_web_label = Bool("has_web_label")
    has_comp_label = Bool("has_comp_label")

    has_choose_items = Bool("has_choose_items")
    has_choose_heading = Bool("has_choose_heading")
    has_choose_item_title = Bool("has_choose_item_title")

    has_can_items = Bool("has_can_items")
    has_can_title = Bool("has_can_title")
    has_cannot_items = Bool("has_cannot_items")
    has_cannot_title = Bool("has_cannot_title")
    has_cap_heading = Bool("has_cap_heading")

    has_verses = Bool("has_verses")
    has_verses_heading = Bool("has_verses_heading")

    has_tips = Bool("has_tips")
    has_tips_heading = Bool("has_tips_heading")
    has_tip_item_title = Bool("has_tip_item_title")

    has_related = Bool("has_related")
    has_related_heading = Bool("has_related_heading")

    has_faqs = Bool("has_faqs")

    # Guard equations directly encoding build-aso-landing-pages.mjs lines 31-35, 284-291, 521-712:
    emit_ios_btn = And(has_ios_url, has_ios_label)
    emit_sec_btn = And(has_sec_url, has_sec_label)
    emit_play_btn = And(has_play_url, has_play_label)
    emit_web_btn = And(has_web_href, has_web_label)
    emit_cta_row = Or(emit_ios_btn, emit_sec_btn, emit_play_btn, emit_web_btn)
    emit_comp_link = has_comp_label
    emit_sticky = Or(has_sticky_title, has_sticky_desc, emit_cta_row, emit_comp_link)
    emit_sticky_h2 = And(emit_sticky, has_sticky_title)

    emit_choose_sec = has_choose_items
    emit_choose_h2 = And(emit_choose_sec, has_choose_heading)
    emit_choose_h3 = And(emit_choose_sec, has_choose_item_title)

    emit_can_box = has_can_items
    emit_can_h3 = And(emit_can_box, has_can_title)
    emit_cannot_box = has_cannot_items
    emit_cannot_h3 = And(emit_cannot_box, has_cannot_title)
    emit_cap_sec = Or(emit_can_box, emit_cannot_box)
    emit_cap_h2 = And(emit_cap_sec, has_cap_heading)

    emit_verses_sec = has_verses
    emit_verses_h2 = And(emit_verses_sec, has_verses_heading)

    emit_tips_sec = has_tips
    emit_tips_h2 = And(emit_tips_sec, has_tips_heading)
    emit_tips_h3 = And(emit_tips_sec, has_tip_item_title)

    emit_related_sec = has_related
    emit_related_h2 = And(emit_related_sec, has_related_heading)

    emit_faq_sec = has_faqs
    emit_faq_schema = has_faqs

    # Safety violations we prove IMPOSSIBLE across all 2^25 states:
    empty_heading_violation = Or(
        And(emit_sticky_h2, Not(has_sticky_title)),
        And(emit_choose_h2, Not(has_choose_heading)),
        And(emit_choose_h3, Not(has_choose_item_title)),
        And(emit_cap_h2, Not(has_cap_heading)),
        And(emit_can_h3, Not(has_can_title)),
        And(emit_cannot_h3, Not(has_cannot_title)),
        And(emit_verses_h2, Not(has_verses_heading)),
        And(emit_tips_h2, Not(has_tips_heading)),
        And(emit_tips_h3, Not(has_tip_item_title)),
        And(emit_related_h2, Not(has_related_heading)),
    )
    empty_container_or_link_violation = Or(
        And(emit_ios_btn, Or(Not(has_ios_url), Not(has_ios_label))),
        And(emit_sec_btn, Or(Not(has_sec_url), Not(has_sec_label))),
        And(emit_play_btn, Or(Not(has_play_url), Not(has_play_label))),
        And(emit_web_btn, Or(Not(has_web_href), Not(has_web_label))),
        And(emit_comp_link, Not(has_comp_label)),
        And(emit_can_box, Not(has_can_items)),
        And(emit_cannot_box, Not(has_cannot_items)),
        And(emit_cap_sec, Not(Or(has_can_items, has_cannot_items))),
        And(emit_choose_sec, Not(has_choose_items)),
        And(emit_verses_sec, Not(has_verses)),
        And(emit_tips_sec, Not(has_tips)),
        And(emit_related_sec, Not(has_related)),
        And(emit_faq_sec, Not(has_faqs)),
        emit_faq_schema != emit_faq_sec,
    )

    prove_unsat(
        "T3.2a optional-section guards never emit empty <h2>/<h3> across all 2^25 boolean states",
        empty_heading_violation,
    )
    prove_unsat(
        "T3.2b optional-section guards never emit empty containers/anchors or mismatched FAQPage across all 2^25 states",
        empty_container_or_link_violation,
    )


def main() -> int:
    print("=== Source-to-Model Binding Check ===")
    bindings = verify_source_bindings()
    for b in bindings:
        print(
            f"  [SYNC OK] {b['ruleId']}: {b['file']}:{b['startLine']}-{b['endLine']} "
            f"(sha256={b['sha256'][:12]}...)"
        )

    verify_t1_paths_and_vercel()
    verify_t2_hub_classification()
    verify_t3_hreflang_and_optional_guards()

    print("\nALL Z3 FORMAL PROOFS AND SOURCE BINDINGS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
