"""Scène Manim V2 : Théorème de Marian Rejewski (1932) — Conjugaison en direct.
Montre qu'en branchant des câbles sur le Plugboard, les lettres changent dans les cycles
mais les LONGUEURS DES CYCLES restent strictement identiques !
Rendu local : manim -pqh manim/cycles_rejewski.py CyclesRejewski
"""

from manim import *
import numpy as np


class CyclesRejewski(Scene):
    def construct(self):
        self.camera.background_color = "#0e1116"

        title = Text("Les Cycles de Marian Rejewski (1932)", font_size=35, color="#ffd670").to_edge(UP, buff=0.32)
        sub = Text("Pourquoi les 150 000 milliards de câbles du Plugboard disparaissent de l'équation", font_size=19, color=GRAY_B).next_to(title, DOWN, buff=0.1)
        self.play(Write(title), FadeIn(sub))

        # Formule de conjugaison
        formula = MathTex(
            r"AD = (S P_1 S^{-1})(S P_4 S^{-1}) = S\,(P_1 P_4)\,S^{-1}",
            font_size=36, color="#7dd3fc"
        ).shift(UP * 1.85)
        self.play(Write(formula))

        # Deux cycles disjoints (longueur 4 et longueur 3) illustrant la structure
        def make_cycle(letters, center, radius, col):
            n = len(letters)
            pts = [center + np.array([radius * np.cos(PI / 2 - k * TAU / n), radius * np.sin(PI / 2 - k * TAU / n), 0]) for k in range(n)]
            nodes = VGroup()
            lbls = VGroup()
            for ch_s, pt in zip(letters, pts):
                c = Circle(radius=0.34, color=col, fill_color="#171d28", fill_opacity=0.95).move_to(pt)
                t = Text(ch_s, font_size=26, color=WHITE, weight=BOLD).move_to(pt)
                nodes.add(c)
                lbls.add(t)
            arrows = VGroup(*[
                Arrow(pts[k], pts[(k + 1) % n], buff=0.40, color="#ffd670", stroke_width=3.5)
                for k in range(n)
            ])
            return nodes, lbls, arrows, pts

        c1_nodes, c1_lbls, c1_arr, c1_pts = make_cycle(["A", "F", "Q", "M"], np.array([-3.0, -0.55, 0]), 1.35, "#60a5fa")
        c2_nodes, c2_lbls, c2_arr, c2_pts = make_cycle(["D", "K", "T"],      np.array([3.0,  -0.55, 0]), 1.25, "#34d399")

        tag1 = Text("Cycle de longueur 4", font_size=20, color="#60a5fa").move_to([-3.0, -2.35, 0])
        tag2 = Text("Cycle de longueur 3", font_size=20, color="#34d399").move_to([3.0,  -2.35, 0])
        sig_box = Text("Signature sans Plugboard :  [4, 3, ...]", font_size=24, color="#ffd670", weight=BOLD).to_edge(DOWN, buff=0.32)

        self.play(Create(c1_nodes), FadeIn(c1_lbls), Create(c1_arr),
                  Create(c2_nodes), FadeIn(c2_lbls), Create(c2_arr),
                  FadeIn(tag1), FadeIn(tag2), Write(sig_box))
        self.wait(1.2)

        # Étape 2 : On branche des câbles sur le Plugboard (S : A↔D, F↔T) !
        plug_banner = Text("On branche le Plugboard S :  A ↔ D   et   F ↔ T !", font_size=24, color="#ff7b72", weight=BOLD).next_to(formula, DOWN, buff=0.25)
        self.play(FadeIn(plug_banner))

        # Échange physique animé des lettres A <-> D et F <-> T entre les deux cycles !
        self.play(
            Swap(c1_lbls[0], c2_lbls[0]),  # A <-> D
            Swap(c1_lbls[1], c2_lbls[2]),  # F <-> T
            Indicate(c1_nodes[0], color="#ff7b72"), Indicate(c2_nodes[0], color="#ff7b72"),
            Indicate(c1_nodes[1], color="#ff7b72"), Indicate(c2_nodes[2], color="#ff7b72"),
            run_time=1.4,
        )

        new_sig = Text("Signature AVEC Plugboard :  [4, 3, ...]  —  STRICTEMENT IDENTIQUE !", font_size=24, color="#34d399", weight=BOLD).to_edge(DOWN, buff=0.32)
        self.play(Transform(sig_box, new_sig))
        self.play(Indicate(tag1, color="#34d399"), Indicate(tag2, color="#34d399"))
        self.wait(1.2)

        final_note = MathTex(
            r"10^{14}\ \text{câblages éliminés} \;\Longrightarrow\; 17\,576\ \text{positions à tester !}",
            font_size=30, color="#ffd670"
        ).next_to(plug_banner, DOWN, buff=0.18)
        self.play(FadeOut(plug_banner), Write(final_note))
        self.wait(2.2)
