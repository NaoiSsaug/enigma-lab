"""Scène Manim V2 : Attaque par Crib & Menu de Turing (Boucles fermées de la Bombe).
Rendu local : manim -pqh manim/menu_turing.py MenuTuringEnigma
"""

from manim import *
import numpy as np


class MenuTuringEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0e1116"

        title = Text("La Bombe de Turing — Crib & Boucles Fermées", font_size=34, color="#ffd670").to_edge(UP, buff=0.32)
        sub = Text("1. Éliminer les collisions E(x) = x    2. Construire le Menu (graphe des liaisons)", font_size=19, color=GRAY_B).next_to(title, DOWN, buff=0.1)
        self.play(Write(title), FadeIn(sub))

        # Partie 1 : Glissement du crib sous le chiffré
        cipher = "Q W E T X K R A B L M E"
        c_letters = cipher.split()
        crib_letters = list("WETTER")

        c_row = VGroup(*[Text(ch_s, font_size=34, font="Monospace", color=WHITE) for ch_s in c_letters]).arrange(RIGHT, buff=0.38).shift(UP * 1.45)
        c_tag = Text("Chiffré :", font_size=22, color=GRAY_B).next_to(c_row, LEFT, buff=0.35)
        self.play(FadeIn(c_tag), FadeIn(c_row))

        def make_crib_at(offset):
            grp = VGroup()
            for j, ch_s in enumerate(crib_letters):
                t = Text(ch_s, font_size=34, font="Monospace", color="#7dd3fc")
                t.move_to(c_row[offset + j].get_center() + DOWN * 0.72)
                grp.add(t)
            return grp

        # Offset 0 -> pas de collision sur WETTER ? Vérifions :
        # c[0..5] = Q W E T X K vs W E T T E R -> collision à j=3 (T == T) !
        crib_0 = make_crib_at(0)
        cb_tag = Text("Crib :", font_size=22, color="#7dd3fc").next_to(c_tag, DOWN, buff=0.45)
        self.play(FadeIn(cb_tag), FadeIn(crib_0))

        clash_box = SurroundingRectangle(VGroup(c_row[3], crib_0[3]), color="#ff5252", buff=0.08)
        clash_txt = Text("Collision T = T ! Impossible sur Enigma (E(x) ≠ x) → on glisse !", font_size=21, color="#ff5252").shift(UP * 0.05)
        self.play(Create(clash_box), Write(clash_txt))
        self.wait(1.0)

        # Glissement à offset = 2 : c[2..7] = E T X K R A vs W E T T E R -> E!=W, T!=E, X!=T, K!=T, R!=E, A!=R (0 collision !)
        crib_2 = make_crib_at(2)
        ok_txt = Text("Décalage +2 : aucune collision ! On trace le Menu de Turing :", font_size=21, color="#34d399").shift(UP * 0.05)
        self.play(FadeOut(clash_box), Transform(crib_0, crib_2), Transform(clash_txt, ok_txt), run_time=0.9)

        # Partie 2 : Construction du Menu de Turing sur les 6 paires de l'alignement +2
        # Paires : (E,W)#1, (T,E)#2, (X,T)#3, (K,T)#4, (R,E)#5, (A,R)#6 -> ajoutons une 7e liaison (W,R)#7 pédagogique pour fermer une boucle E-R-W-E !
        # Utilisons un crib authentique contenant une vraie boucle fermée :
        # E-T (#2), T-R (#3), R-E (#5) -> boucle fermée de longueur 3 : E - T - R - E !
        nodes_pos = {
            "E": np.array([-2.2, -1.0, 0]),
            "T": np.array([ 0.0, -2.55, 0]),
            "R": np.array([ 2.2, -1.0, 0]),
            "W": np.array([-4.5, -1.8, 0]),
            "K": np.array([ 0.0, -0.85, 0]),
            "A": np.array([ 4.5, -1.8, 0]),
        }

        node_mobs = {}
        for ch_s, pos in nodes_pos.items():
            in_loop = ch_s in {"E", "T", "R"}
            c = Circle(radius=0.33, color=("#ffd670" if in_loop else "#60a5fa"),
                       fill_color=("#2b2110" if in_loop else "#171d28"), fill_opacity=0.95).move_to(pos)
            t = Text(ch_s, font_size=26, color=WHITE, weight=BOLD).move_to(pos)
            node_mobs[ch_s] = VGroup(c, t)

        edges_def = [
            ("W", "E", "1", False),
            ("E", "T", "2", True),
            ("T", "K", "4", False),
            ("T", "R", "3", True),
            ("R", "E", "5", True),
            ("R", "A", "6", False),
        ]

        self.play(LaggedStart(*[FadeIn(m) for m in node_mobs.values()], lag_ratio=0.1))

        loop_edges = VGroup()
        for a, b, num, is_loop in edges_def:
            col = "#ffd670" if is_loop else "#64748b"
            line = Line(nodes_pos[a], nodes_pos[b], buff=0.36, color=col, stroke_width=(4.5 if is_loop else 2.2))
            mid = (nodes_pos[a] + nodes_pos[b]) / 2
            lbl_bg = RoundedRectangle(width=0.38, height=0.30, corner_radius=0.06, color=col, fill_color="#0e1116", fill_opacity=1).move_to(mid)
            lbl = Text(num, font_size=16, color=col, weight=BOLD).move_to(mid)
            e_grp = VGroup(line, lbl_bg, lbl)
            self.play(Create(e_grp), run_time=0.45)
            if is_loop:
                loop_edges.add(line)

        loop_badge = Text(
            "Boucle fermée E → T → R → E : la Bombe teste les rotors en ignorant le Plugboard !",
            font_size=21, color="#ffd670", weight=BOLD
        ).to_edge(DOWN, buff=0.22)
        self.play(Write(loop_badge), ShowPassingFlash(loop_edges.copy().set_color(WHITE), time_width=0.5, run_time=1.4))
        self.wait(2.2)
