"""Scène Manim V2 : Rotors circulaires 26 contacts, câblage interne illuminé
et formule (i + p - r) mod 26 dans Enigma I.
Rendu local : manim -pqh manim/trajet_signal.py TrajetSignalEnigma
"""

from manim import *
import numpy as np
import sys
from pathlib import Path

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
ROTOR_WIRINGS = {
    "I":   "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
    "II":  "AJDKSIRUXBLHWTMCQGZNPYFVOE",
    "III": "BDFHJLCPRTXVZNYEIWGAKMUSQO",
}
UKW_B = "YRUHQSLDPXNGOKMIEBFZCWVJAT"


def idx(ch: str) -> int:
    return ord(ch) - 65


def ch(i: int) -> str:
    return ALPHABET[i % 26]


def compute_trace_standalone(letter="A", positions="AAA", rings="AAA", pairs=("AD", "FT")):
    """Calcul exact Enigma I (I-II-III, UKW-B) autonome."""
    pb = list(range(26))
    for p in pairs:
        a, b = idx(p[0]), idx(p[1])
        pb[a], pb[b] = b, a

    # Avance rotor droit avant passage (AAA -> AAB)
    pos = [idx(c) for c in positions]
    rng = [idx(c) for c in rings]
    pos[2] = (pos[2] + 1) % 26

    def fwd(wiring, p, r, x):
        s = (p - r) % 26
        return (idx(wiring[(x + s) % 26]) - s) % 26

    def bwd(wiring, p, r, x):
        s = (p - r) % 26
        target = ch((x + s) % 26)
        return (wiring.index(target) - s) % 26

    x0 = idx(letter)
    s_pb_in = pb[x0]
    s_r_fwd = fwd(ROTOR_WIRINGS["III"], pos[2], rng[2], s_pb_in)
    s_m_fwd = fwd(ROTOR_WIRINGS["II"],  pos[1], rng[1], s_r_fwd)
    s_l_fwd = fwd(ROTOR_WIRINGS["I"],   pos[0], rng[0], s_m_fwd)
    s_ref = idx(UKW_B[s_l_fwd])
    s_l_bwd = bwd(ROTOR_WIRINGS["I"],   pos[0], rng[0], s_ref)
    s_m_bwd = bwd(ROTOR_WIRINGS["II"],  pos[1], rng[1], s_l_bwd)
    s_r_bwd = bwd(ROTOR_WIRINGS["III"], pos[2], rng[2], s_m_bwd)
    s_pb_out = pb[s_r_bwd]

    return {
        "pos": pos,
        "rng": rng,
        "in": x0,
        "pb_in": s_pb_in,
        "r_fwd": s_r_fwd,
        "m_fwd": s_m_fwd,
        "l_fwd": s_l_fwd,
        "ref": s_ref,
        "l_bwd": s_l_bwd,
        "m_bwd": s_m_bwd,
        "r_bwd": s_r_bwd,
        "out": s_pb_out,
    }


def contact_pt(center, radius, index):
    angle = PI / 2 - (index % 26) * TAU / 26
    return center + np.array([radius * np.cos(angle), radius * np.sin(angle), 0.0])


class TrajetSignalEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0e1116"

        # Titre
        title = Text("ENIGMA I — Rotors circulaires & trajet électrique", font_size=34, color="#ffd670")
        subtitle = Text("Rotors I - II - III | Réflecteur UKW-B | Plugboard : A↔D, F↔T", font_size=19, color=GRAY_B)
        subtitle.next_to(title, DOWN, buff=0.12)
        header = VGroup(title, subtitle).to_edge(UP, buff=0.3)
        self.play(FadeIn(header, shift=DOWN * 0.2))

        t = compute_trace_standalone("A", "AAA", "AAA", ("AD", "FT"))

        # Centres des 4 disques : UKW-B | Rotor I (G) | Rotor II (M) | Rotor III (D)
        centers = [
            np.array([-4.6, -0.15, 0.0]),
            np.array([-1.6, -0.15, 0.0]),
            np.array([1.4,  -0.15, 0.0]),
            np.array([4.4,  -0.15, 0.0]),
        ]
        R = 1.18

        def build_disk(center, label_str, border_col, wiring_str=None, shift=0):
            grp = VGroup()
            outer = Circle(radius=R, color=border_col, stroke_width=3, fill_color="#181d26", fill_opacity=0.85).move_to(center)
            inner = Circle(radius=R * 0.82, color=border_col, stroke_width=1, stroke_opacity=0.35).move_to(center)
            lbl = Text(label_str, font_size=18, color=WHITE, weight=BOLD).next_to(outer, UP, buff=0.18)
            grp.add(outer, inner, lbl)

            dots = VGroup()
            for k in range(26):
                p = contact_pt(center, R * 0.88, k)
                dots.add(Dot(p, radius=0.032, color="#c99a3e"))
            grp.add(dots)

            # Fils de cuivre internes en arrière-plan (discrets)
            wires = VGroup()
            if wiring_str:
                for k in range(26):
                    out_k = (idx(wiring_str[(k + shift) % 26]) - shift) % 26
                    p1 = contact_pt(center, R * 0.88, k)
                    p2 = contact_pt(center, R * 0.88, out_k)
                    line = CubicBezier(p1, center * 0.65 + p1 * 0.35, center * 0.65 + p2 * 0.35, p2,
                                       color="#a66332", stroke_width=1.1, stroke_opacity=0.25)
                    wires.add(line)
            else:
                # Réflecteur : 13 paires
                seen = set()
                for k in range(26):
                    out_k = idx(UKW_B[k])
                    if (out_k, k) in seen:
                        continue
                    seen.add((k, out_k))
                    p1 = contact_pt(center, R * 0.88, k)
                    p2 = contact_pt(center, R * 0.88, out_k)
                    arc = CubicBezier(p1, center, center, p2, color="#ef5350", stroke_width=1.2, stroke_opacity=0.28)
                    wires.add(arc)
            grp.add(wires)
            return grp

        disk_ukw = build_disk(centers[0], "UKW-B", "#ef5350", wiring_str=None)
        disk_r1  = build_disk(centers[1], "Rotor I (A)", "#60a5fa", ROTOR_WIRINGS["I"], shift=0)
        disk_r2  = build_disk(centers[2], "Rotor II (A)", "#60a5fa", ROTOR_WIRINGS["II"], shift=0)
        disk_r3  = build_disk(centers[3], "Rotor III (A→B)", "#f0b429", ROTOR_WIRINGS["III"], shift=0)

        self.play(LaggedStart(FadeIn(disk_ukw), FadeIn(disk_r1), FadeIn(disk_r2), FadeIn(disk_r3), lag_ratio=0.15))

        # Rotation physique du Rotor III avant le passage du courant (A -> B : -1/26 de tour)
        rot_note = Text("1. Appui sur la touche A : le Rotor III tourne d'un cran (AAA → AAB)", font_size=21, color="#ffd670").to_edge(DOWN, buff=0.95)
        self.play(Write(rot_note))
        self.play(Rotate(disk_r3[3], angle=-TAU / 26, about_point=centers[3]),
                  Rotate(disk_r3[4], angle=-TAU / 26, about_point=centers[3]), run_time=0.8)

        # Formule mathématique du décalage en bas
        formula_box = RoundedRectangle(width=12.4, height=0.85, corner_radius=0.12, color="#38bdf8", fill_color="#111722", fill_opacity=0.9).to_edge(DOWN, buff=0.22)
        formula = MathTex(
            r"y = \bigl(R\bigl((i + p - r) \bmod 26\bigr) - (p - r)\bigr) \bmod 26",
            font_size=30, color="#7dd3fc"
        ).move_to(formula_box)
        self.play(FadeOut(rot_note), FadeIn(formula_box), Write(formula))

        # --- TRAJET ALLER (OR) ---
        GOLD_COL = "#ffb830"
        CYAN_COL = "#38bdf8"
        RED_COL  = "#ff4d4d"

        # Badge Entrée + Plugboard A -> D
        pb_txt = Text(f"Entrée A → Plugboard → {ch(t['pb_in'])}", font_size=20, color=GOLD_COL).next_to(disk_r3, DOWN, buff=0.28)
        self.play(FadeIn(pb_txt))

        def glowing_wire(center, i_in, i_out, col):
            p1 = contact_pt(center, R * 0.88, i_in)
            p2 = contact_pt(center, R * 0.88, i_out)
            curve = CubicBezier(p1, center * 0.55 + p1 * 0.45, center * 0.55 + p2 * 0.45, p2, color=col, stroke_width=5)
            d1 = Dot(p1, radius=0.075, color=col)
            d2 = Dot(p2, radius=0.075, color=col)
            return VGroup(curve, d1, d2)

        def bridge(c_from, c_to, contact_i, col):
            p1 = contact_pt(c_from, R * 0.88, contact_i)
            p2 = contact_pt(c_to, R * 0.88, contact_i)
            return DashedLine(p1, p2, color=col, stroke_width=3.5, dash_length=0.14)

        # Aller : R3 -> R2 -> R1 -> UKW
        w_r3_f = glowing_wire(centers[3], t["pb_in"], t["r_fwd"], GOLD_COL)
        b_32_f = bridge(centers[3], centers[2], t["r_fwd"], GOLD_COL)
        w_r2_f = glowing_wire(centers[2], t["r_fwd"], t["m_fwd"], GOLD_COL)
        b_21_f = bridge(centers[2], centers[1], t["m_fwd"], GOLD_COL)
        w_r1_f = glowing_wire(centers[1], t["m_fwd"], t["l_fwd"], GOLD_COL)
        b_1u_f = bridge(centers[1], centers[0], t["l_fwd"], GOLD_COL)

        self.play(Create(w_r3_f), run_time=0.65)
        self.play(Create(b_32_f), Create(w_r2_f), run_time=0.75)
        self.play(Create(b_21_f), Create(w_r1_f), run_time=0.75)
        self.play(Create(b_1u_f), run_time=0.45)

        # Réflecteur (ROUGE)
        w_ukw = glowing_wire(centers[0], t["l_fwd"], t["ref"], RED_COL)
        ref_lbl = Text(f"UKW : {ch(t['l_fwd'])} ↔ {ch(t['ref'])}", font_size=19, color=RED_COL).next_to(disk_ukw, DOWN, buff=0.28)
        self.play(Create(w_ukw), FadeIn(ref_lbl), run_time=0.75)

        # Retour (CYAN) : UKW -> R1^-1 -> R2^-1 -> R3^-1 -> Plugboard -> Lampe
        b_u1_b = bridge(centers[0], centers[1], t["ref"], CYAN_COL)
        w_r1_b = glowing_wire(centers[1], t["ref"], t["l_bwd"], CYAN_COL)
        b_12_b = bridge(centers[1], centers[2], t["l_bwd"], CYAN_COL)
        w_r2_b = glowing_wire(centers[2], t["l_bwd"], t["m_bwd"], CYAN_COL)
        b_23_b = bridge(centers[2], centers[3], t["m_bwd"], CYAN_COL)
        w_r3_b = glowing_wire(centers[3], t["m_bwd"], t["r_bwd"], CYAN_COL)

        self.play(Create(b_u1_b), Create(w_r1_b), run_time=0.75)
        self.play(Create(b_12_b), Create(w_r2_b), run_time=0.75)
        self.play(Create(b_23_b), Create(w_r3_b), run_time=0.75)

        # Résultat final
        lamp_badge = Text(
            f"Retour Plugboard ({ch(t['r_bwd'])}→{ch(t['out'])})  ⇒  Lampe allumée : {ch(t['out'])}",
            font_size=22, color=CYAN_COL, weight=BOLD
        ).next_to(formula_box, UP, buff=0.16)
        self.play(FadeOut(pb_txt), FadeOut(ref_lbl), Write(lamp_badge))
        self.play(Flash(contact_pt(centers[3], R * 0.88, t["r_bwd"]), color=CYAN_COL, flash_radius=0.55))
        self.wait(2.2)
