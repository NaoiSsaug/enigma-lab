"""Scène Manim : Trajet électrique aller-retour d'une lettre dans Enigma I.
Rendu local : manim -pqh manim/trajet_signal.py TrajetSignalEnigma
"""

from manim import *
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1] / "python"))
from enigma import EnigmaMachine


class TrajetSignalEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0f1419"

        title = Text("ENIGMA I — Trajet électrique aller / retour", font_size=34, color=GOLD)
        subtitle = Text("Rotors I - II - III | Réflecteur UKW-B | Position AAA", font_size=20, color=GRAY_B)
        subtitle.next_to(title, DOWN, buff=0.15)
        header = VGroup(title, subtitle).to_edge(UP, buff=0.4)
        self.play(FadeIn(header))

        # Calcul authentique via le moteur Python
        machine = EnigmaMachine(
            rotors=("I", "II", "III"),
            reflector="UKW-B",
            positions="AAA",
            plugboard_pairs=["AD", "FT"],
        )
        trace = machine.encrypt_letter_with_trace("A")

        # Blocs de gauche à droite : Réflecteur | Rotor I | Rotor II | Rotor III | Plugboard | Clavier/Lampes
        labels = ["UKW-B", "Rotor I\n(G)", "Rotor II\n(M)", "Rotor III\n(D)", "Plugboard", "Clavier /\nLampes"]
        colors = [RED_C, BLUE_C, BLUE_C, BLUE_C, GREEN_C, GOLD_C]
        boxes = VGroup()
        for lbl, col in zip(labels, colors):
            rect = RoundedRectangle(width=1.7, height=3.2, corner_radius=0.15, color=col, fill_opacity=0.14)
            txt = Text(lbl, font_size=20, color=WHITE).move_to(rect.get_top() + DOWN * 0.45)
            boxes.add(VGroup(rect, txt))

        boxes.arrange(RIGHT, buff=0.35).shift(DOWN * 0.35)
        self.play(LaggedStart(*[Create(b) for b in boxes], lag_ratio=0.1))

        # Chemin Aller (haut, doré) : Clavier -> Plugboard -> R3 -> R2 -> R1 -> UKW-B
        fwd_letters = [
            trace.input_letter,
            trace.after_plugboard_in,
            trace.after_right_fwd,
            trace.after_middle_fwd,
            trace.after_left_fwd,
        ]
        # Indices des boîtes de droite à gauche : 5 -> 4 -> 3 -> 2 -> 1 -> 0
        fwd_y = 0.25
        bwd_y = -0.95

        dot = Dot(color=YELLOW, radius=0.12)
        start_pt = boxes[5][0].get_center() + UP * fwd_y
        dot.move_to(start_pt)
        in_badge = Text(f"Entrée : {trace.input_letter}", font_size=24, color=YELLOW).next_to(boxes[5], DOWN, buff=0.35)
        self.play(FadeIn(dot), Write(in_badge))

        fwd_order = [5, 4, 3, 2, 1, 0]
        for step_i in range(len(fwd_order) - 1):
            p1 = boxes[fwd_order[step_i]][0].get_center() + UP * fwd_y
            p2 = boxes[fwd_order[step_i + 1]][0].get_center() + UP * fwd_y
            arrow = Arrow(p1, p2, buff=0.18, color=YELLOW, stroke_width=4)
            letter_txt = Text(fwd_letters[step_i], font_size=22, color=YELLOW).next_to(arrow, UP, buff=0.08)
            self.play(Create(arrow), dot.animate.move_to(p2), FadeIn(letter_txt), run_time=0.65)

        # Réflexion dans UKW-B
        ref_p1 = boxes[0][0].get_center() + UP * fwd_y
        ref_p2 = boxes[0][0].get_center() + UP * bwd_y
        ref_arc = CurvedArrow(ref_p1, ref_p2, angle=TAU / 4, color=RED_C, stroke_width=4)
        ref_txt = Text(trace.after_reflector, font_size=22, color=RED_C).next_to(ref_arc, LEFT, buff=0.1)
        self.play(Create(ref_arc), dot.animate.set_color(TEAL_B).move_to(ref_p2), FadeIn(ref_txt), run_time=0.7)

        # Chemin Retour (bas, cyan) : UKW-B -> R1^-1 -> R2^-1 -> R3^-1 -> Plugboard -> Lampe
        bwd_letters = [
            trace.after_reflector,
            trace.after_left_bwd,
            trace.after_middle_bwd,
            trace.after_right_bwd,
            trace.output_letter,
        ]
        bwd_order = [0, 1, 2, 3, 4, 5]
        for step_i in range(len(bwd_order) - 1):
            p1 = boxes[bwd_order[step_i]][0].get_center() + UP * bwd_y
            p2 = boxes[bwd_order[step_i + 1]][0].get_center() + UP * bwd_y
            arrow = Arrow(p1, p2, buff=0.18, color=TEAL_B, stroke_width=4)
            letter_txt = Text(bwd_letters[step_i], font_size=22, color=TEAL_B).next_to(arrow, DOWN, buff=0.08)
            self.play(Create(arrow), dot.animate.move_to(p2), FadeIn(letter_txt), run_time=0.65)

        out_badge = Text(f"Lampe allumée : {trace.output_letter}", font_size=26, color=TEAL_B).to_edge(DOWN, buff=0.35)
        self.play(Write(out_badge), Flash(dot, color=TEAL_B, flash_radius=0.5))
        self.wait(2)
