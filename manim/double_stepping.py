"""Scène Manim V2 : Mécanisme physique des encoches et des 3 cliquets (pawls)
expliquant l'anomalie du Double-Stepping (ADU -> ADV -> AEW -> BFX -> BFY).
Rendu local : manim -pqh manim/double_stepping.py DoubleSteppingEnigma
"""

from manim import *


class DoubleSteppingEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0e1116"

        title = Text("Anomalie du Double-Stepping — Mécanique des Cliquets", font_size=33, color="#ffd670").to_edge(UP, buff=0.35)
        subtitle = Text("Rotors I (encoche Q), II (encoche E), III (encoche V)", font_size=20, color=GRAY_B).next_to(title, DOWN, buff=0.12)
        self.play(Write(title), FadeIn(subtitle))

        # 3 tambours + encoches visuelles + 3 cliquets en dessous
        x_pos = [-3.3, 0.0, 3.3]
        names = ["Rotor I (G)\nEncoche : Q", "Rotor II (M)\nEncoche : E", "Rotor III (D)\nEncoche : V"]

        windows = VGroup()
        notch_slots = VGroup()
        pawls = VGroup()

        for x, lbl in zip(x_pos, names):
            box = RoundedRectangle(width=2.1, height=2.1, corner_radius=0.22, color="#60a5fa",
                                   fill_color="#171d28", fill_opacity=0.9).move_to([x, 0.55, 0])
            name_t = Text(lbl, font_size=18, color=GRAY_A).next_to(box, UP, buff=0.18)
            # Anneau d'encoche sous la fenêtre
            ring = RoundedRectangle(width=1.7, height=0.36, corner_radius=0.08, color="#9e7a34",
                                    fill_color="#2a2218", fill_opacity=1).next_to(box, DOWN, buff=0.15)
            notch = Rectangle(width=0.45, height=0.26, color="#ef5350", fill_color="#0e1116", fill_opacity=1).move_to(ring.get_center() + RIGHT * 0.55)
            # Cliquet (pawl) articulé sous l'anneau
            pawl = VGroup(
                Polygon([-0.18, -0.75, 0], [0.18, -0.75, 0], [0.08, 0.0, 0], [-0.08, 0.0, 0],
                        color="#e8b347", fill_color="#c99a3e", fill_opacity=0.9),
                Dot([0, -0.75, 0], radius=0.09, color=WHITE),
            ).next_to(ring, DOWN, buff=0.22)

            windows.add(VGroup(box, name_t))
            notch_slots.add(VGroup(ring, notch))
            pawls.add(pawl)

        bar = Line([-4.4, -2.05, 0], [4.4, -2.05, 0], color=GRAY_A, stroke_width=6)
        bar_lbl = Text("Barre d'entraînement des 3 cliquets (actionnée à chaque touche)", font_size=16, color=GRAY_B).next_to(bar, DOWN, buff=0.12)

        self.play(Create(windows), FadeIn(notch_slots), FadeIn(pawls), Create(bar), FadeIn(bar_lbl))

        # (L, M, R, notch_centered_flags, pawls_engaged_flags, color, caption)
        states = [
            ("A", "D", "U", [False, False, False], [False, False, True],  WHITE,
             "Départ ADU : seul le cliquet droit engage une dent (les encoches de II et III sont fermées)."),
            ("A", "D", "V", [False, False, True],  [False, False, True],  "#ffd670",
             "Frappe 1 (ADU → ADV) : le rotor III arrive sur son encoche V ! Le cliquet central s'ouvre."),
            ("A", "E", "W", [False, True,  False], [False, True,  True],  "#38bdf8",
             "Frappe 2 (ADV → AEW) : le cliquet central pousse II → II arrive aussitôt sur son encoche E !"),
            ("B", "F", "X", [False, False, False], [True,  True,  True],  "#ff5252",
             "Frappe 3 (DOUBLE-STEPPING AEW → BFX) : le cliquet gauche tombe dans E et entraîne I ET II !"),
            ("B", "F", "Y", [False, False, False], [False, False, True],  "#34d399",
             "Frappe 4 (BFX → BFY) : le rotor II a avancé 2 fois de suite (D→E→F) ! Retour au rythme normal."),
        ]

        letters = VGroup(*[
            Text(ch_s, font_size=74, color=WHITE, weight=BOLD).move_to(windows[i][0].get_center())
            for i, ch_s in enumerate(states[0][:3])
        ])
        caption = Text(states[0][6], font_size=20, color=WHITE).to_edge(DOWN, buff=0.22)
        self.play(FadeIn(letters), Write(caption))
        self.wait(1.3)

        for idx_s in range(1, len(states)):
            l0, l1, l2, notch_open, engaged, col, desc = states[idx_s]

            # 1. Impulsion des cliquets engagés
            kick_anims = []
            for k in range(3):
                if engaged[k]:
                    kick_anims.append(pawls[k].animate.shift(UP * 0.28).set_color("#ff5252" if idx_s == 3 else "#ffd670"))
            self.play(*kick_anims, run_time=0.35)

            # 2. Rotation des lettres + alignement des encoches
            new_letters = VGroup(*[
                Text(c, font_size=74, color=col, weight=BOLD).move_to(windows[i][0].get_center())
                for i, c in enumerate((l0, l1, l2))
            ])
            notch_anims = []
            for k in range(3):
                target_x = notch_slots[k][0].get_center()[0] + (0.0 if notch_open[k] else 0.55)
                notch_anims.append(notch_slots[k][1].animate.set_x(target_x))
                if notch_open[k]:
                    notch_anims.append(notch_slots[k][1].animate.set_fill("#ef5350", opacity=0.85))
                else:
                    notch_anims.append(notch_slots[k][1].animate.set_fill("#0e1116", opacity=1.0))

            new_caption = Text(desc, font_size=20, color=col).to_edge(DOWN, buff=0.22)
            self.play(Transform(letters, new_letters), *notch_anims, Transform(caption, new_caption), run_time=0.75)

            # 3. Retour des cliquets
            reset_anims = []
            for k in range(3):
                if engaged[k]:
                    reset_anims.append(pawls[k].animate.shift(DOWN * 0.28).set_color("#c99a3e"))
            self.play(*reset_anims, run_time=0.3)

            if idx_s == 3:
                badge = Text("⚡ DOUBLE-STEPPING : LES 3 ROTORS AVANCENT ENSEMBLE !", font_size=22, color="#ff5252", weight=BOLD).next_to(subtitle, DOWN, buff=0.14)
                self.play(FadeIn(badge), Indicate(windows[0][0], color="#ff5252"), Indicate(windows[1][0], color="#ff5252"))
                self.wait(1.6)
                self.play(FadeOut(badge))
            else:
                self.wait(1.1)

        self.wait(1.5)
