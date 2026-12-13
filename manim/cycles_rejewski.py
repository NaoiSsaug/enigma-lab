"""Scène Manim : Les cycles caractéristiques de Marian Rejewski (1932).
Rendu local : manim -pqh manim/cycles_rejewski.py CyclesRejewski
"""

from manim import *


class CyclesRejewski(Scene):
    def construct(self):
        self.camera.background_color = "#0f1419"

        title = Text("Les Cycles de Marian Rejewski (1932)", font_size=36, color=GOLD).to_edge(UP, buff=0.4)
        self.play(Write(title))

        # Explication de la clé doublée
        eq = Text("Clé de message répétée :  K L M  K L M", font_size=28, color=WHITE).shift(UP * 1.9)
        self.play(FadeIn(eq))

        formula = MathTex(
            r"AD = S \circ P_1 \circ S^{-1} \circ S \circ P_4 \circ S^{-1} = S \circ (P_1 \circ P_4) \circ S^{-1}",
            font_size=34,
            color=TEAL_B,
        ).next_to(eq, DOWN, buff=0.5)
        self.play(Write(formula))

        box = SurroundingRectangle(formula, color=GOLD, buff=0.2)
        self.play(Create(box))

        insight = Text(
            "Deux permutations conjuguées ont EXACTEMENT les mêmes longueurs de cycles !",
            font_size=24,
            color=YELLOW,
        ).next_to(box, DOWN, buff=0.5)
        self.play(Write(insight))

        # Exemple visuel d'un cycle de longueur 4
        cycle_nodes = ["A", "F", "Q", "M"]
        positions = [LEFT * 2 + DOWN * 1.5, RIGHT * 2 + DOWN * 1.5, RIGHT * 2 + DOWN * 2.9, LEFT * 2 + DOWN * 2.9]
        circles = VGroup()
        for ch, pos in zip(cycle_nodes, positions):
            c = Circle(radius=0.35, color=BLUE_C, fill_opacity=0.2).move_to(pos)
            t = Text(ch, font_size=26, color=WHITE).move_to(pos)
            circles.add(VGroup(c, t))

        arrows = VGroup(*[
            Arrow(positions[i], positions[(i + 1) % 4], buff=0.42, color=GOLD)
            for i in range(4)
        ])

        self.play(LaggedStart(*[Create(c) for c in circles], lag_ratio=0.15))
        self.play(LaggedStart(*[Create(a) for a in arrows], lag_ratio=0.15))

        conclusion = Text(
            "Le tableau de connexions (10¹⁴ combinaisons) disparaît de l'équation !",
            font_size=24,
            color=GREEN_C,
        ).to_edge(DOWN, buff=0.25)
        self.play(FadeIn(conclusion))
        self.wait(2.5)
