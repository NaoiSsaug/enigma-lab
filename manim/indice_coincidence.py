"""Scène Manim V2 : Analyse de fréquences, Indice de Coïncidence (IC)
et saut combinatoire d'Enigma I vers Enigma M4 (Kriegsmarine).
Rendu local : manim -pqh manim/indice_coincidence.py IndiceCoincidenceEnigma
"""

from manim import *


class IndiceCoincidenceEnigma(Scene):
    def construct(self):
        self.camera.background_color = "#0e1116"

        title = Text("Fréquences, Indice de Coïncidence & Enigma M4", font_size=33, color="#ffd670").to_edge(UP, buff=0.32)
        self.play(Write(title))

        # Partie 1 : Histogramme de 12 lettres clés en français vs chiffré Enigma
        labels = ["E", "A", "S", "I", "N", "T", "R", "U", "L", "O", "K", "W"]
        fr_vals = [14.7, 7.6, 7.9, 7.5, 7.1, 7.2, 6.6, 6.3, 5.5, 5.4, 0.2, 0.1]
        en_vals = [3.9,  4.1, 3.7, 3.8, 4.0, 3.6, 3.9, 4.2, 3.8, 3.7, 3.9, 4.0]

        chart_fr = BarChart(
            values=fr_vals,
            bar_names=labels,
            y_range=[0, 16, 4],
            y_length=3.5,
            x_length=9.6,
            bar_colors=["#f0b429"],
            bar_fill_opacity=0.88,
        ).shift(DOWN * 0.25)

        chart_en = BarChart(
            values=en_vals,
            bar_names=labels,
            y_range=[0, 16, 4],
            y_length=3.5,
            x_length=9.6,
            bar_colors=["#38bdf8"],
            bar_fill_opacity=0.88,
        ).shift(DOWN * 0.25)

        ic_label = MathTex(
            r"\text{Texte français en clair : } \mathrm{IC} = \frac{\sum n_i(n_i - 1)}{N(N - 1)} \approx 0{,}074",
            font_size=30, color="#ffd670"
        ).next_to(title, DOWN, buff=0.28)

        self.play(Write(ic_label), Create(chart_fr), run_time=1.3)
        self.wait(1.3)

        # Morphing vers la distribution plate d'Enigma
        ic_enigma = MathTex(
            r"\text{Après chiffrement Enigma : spectre plat } \Longrightarrow \mathrm{IC} \approx 0{,}0385 \approx \frac{1}{26}",
            font_size=30, color="#38bdf8"
        ).next_to(title, DOWN, buff=0.28)

        flat_line = DashedLine(
            chart_en.c2p(0, 3.85), chart_en.c2p(12, 3.85),
            color="#34d399", stroke_width=3
        )
        flat_txt = Text("Hasard uniforme (3,85 %)", font_size=18, color="#34d399").next_to(flat_line, UP, buff=0.08).align_to(flat_line, RIGHT)

        self.play(Transform(chart_fr, chart_en), Transform(ic_label, ic_enigma), run_time=1.5)
        self.play(Create(flat_line), FadeIn(flat_txt))
        self.wait(1.5)

        # Partie 2 : Saut combinatoire Enigma I -> Enigma M4 (4 rotors)
        self.play(FadeOut(chart_fr), FadeOut(flat_line), FadeOut(flat_txt), FadeOut(ic_label))

        m_title = Text("Saut combinatoire : Enigma I (3 rotors)  vs  Enigma M4 (U-Boot)", font_size=26, color=WHITE).next_to(title, DOWN, buff=0.35)
        self.play(Write(m_title))

        box_i = RoundedRectangle(width=5.4, height=3.3, corner_radius=0.18, color="#f0b429", fill_color="#1c1712", fill_opacity=0.9).shift(LEFT * 3.1 + DOWN * 0.6)
        box_m4 = RoundedRectangle(width=5.4, height=3.3, corner_radius=0.18, color="#38bdf8", fill_color="#111a28", fill_opacity=0.9).shift(RIGHT * 3.1 + DOWN * 0.6)

        txt_i = VGroup(
            Text("ENIGMA I (Wehrmacht)", font_size=23, color="#ffd670", weight=BOLD),
            Text("3 rotors choisis parmi 5", font_size=18, color=GRAY_A),
            Text("10 câbles sur le Plugboard", font_size=18, color=GRAY_A),
            MathTex(r"\approx 1{,}59 \times 10^{20}\ \text{clés}", font_size=34, color="#ffd670"),
        ).arrange(DOWN, buff=0.24).move_to(box_i)

        txt_m4 = VGroup(
            Text("ENIGMA M4 (Kriegsmarine)", font_size=23, color="#38bdf8", weight=BOLD),
            Text("3 rotors parmi 8 + 4e rotor (β / γ)", font_size=18, color=GRAY_A),
            Text("Réflecteurs minces UKW-B/C thin", font_size=18, color=GRAY_A),
            MathTex(r"\approx 5{,}3 \times 10^{22}\ \text{clés}\;(\times 330)", font_size=32, color="#38bdf8"),
        ).arrange(DOWN, buff=0.24).move_to(box_m4)

        self.play(FadeIn(box_i), Write(txt_i))
        self.play(FadeIn(box_m4), Write(txt_m4))
        self.wait(2.4)
