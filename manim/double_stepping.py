"""Scène Manim : L'anomalie mécanique du Double-Stepping sur Enigma I.
Rendu local : manim -pqh manim/double_stepping.py DoubleSteppingEnigma
"""

from manim import *


class DoubleSteppingEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0f1419"

        title = Text("L'anomalie du Double-Stepping", font_size=38, color=GOLD).to_edge(UP, buff=0.45)
        subtitle = Text(
            "Rotors I (encoche Q), II (encoche E), III (encoche V)",
            font_size=22,
            color=GRAY_B,
        ).next_to(title, DOWN, buff=0.15)
        self.play(Write(title), FadeIn(subtitle))

        # 3 fenêtres de rotors
        windows = VGroup(*[
            RoundedRectangle(width=1.8, height=2.2, corner_radius=0.2, color=BLUE_C, fill_opacity=0.15)
            for _ in range(3)
        ]).arrange(RIGHT, buff=0.8).shift(UP * 0.2)

        rotor_names = ["Rotor I (G)", "Rotor II (M)", "Rotor III (D)"]
        name_labels = VGroup(*[
            Text(n, font_size=20, color=GRAY_A).next_to(w, UP, buff=0.2)
            for n, w in zip(rotor_names, windows)
        ])
        self.play(Create(windows), FadeIn(name_labels))

        states = [
            ("A", "D", "U", "Position initiale : aucun rotor sur son encoche"),
            ("A", "D", "V", "Frappe 1 : seul le rotor III avance -> arrive sur son encoche V !"),
            ("A", "E", "W", "Frappe 2 : III entraîne II -> II arrive sur son encoche E !"),
            ("B", "F", "X", "Frappe 3 (DOUBLE-STEPPING) : II avance encore ET entraîne I !"),
            ("B", "F", "Y", "Frappe 4 : retour au rythme normal (seul III avance)"),
        ]

        letters = VGroup(*[
            Text(ch, font_size=72, color=WHITE).move_to(w.get_center())
            for ch, w in zip(states[0][:3], windows)
        ])
        caption = Text(states[0][3], font_size=24, color=YELLOW).to_edge(DOWN, buff=0.7)
        self.play(FadeIn(letters), Write(caption))
        self.wait(1.2)

        for idx in range(1, len(states)):
            l0, l1, l2, desc = states[idx]
            new_letters = VGroup(*[
                Text(ch, font_size=72, color=(RED_C if idx == 3 else WHITE)).move_to(w.get_center())
                for ch, w in zip((l0, l1, l2), windows)
            ])
            new_caption = Text(desc, font_size=24, color=(RED_C if idx == 3 else YELLOW)).to_edge(DOWN, buff=0.7)
            self.play(
                Transform(letters, new_letters),
                Transform(caption, new_caption),
                run_time=0.8,
            )
            if idx == 3:
                self.play(Indicate(windows[0], color=RED_C), Indicate(windows[1], color=RED_C))
            self.wait(1.5)

        self.wait(1.5)
