"""Suite de tests unitaires vérifiant la fidélité historique d'Enigma I."""

import unittest
from enigma import EnigmaMachine
from cryptanalyse import (
    find_valid_crib_positions,
    crack_positions_by_crib,
    rejewski_characteristic_cycles,
)


class TestEnigmaHistorical(unittest.TestCase):
    def test_standard_vector_aaaaa(self):
        """Vecteur de test historique officiel : I-II-III, UKW-B, AAA, sans plugboard -> BDZGO."""
        m = EnigmaMachine(rotors=("I", "II", "III"), reflector="UKW-B", positions="AAA")
        self.assertEqual(m.process_text("AAAAA"), "BDZGO")

    def test_reversibility_with_plugboard_and_rings(self):
        """Chiffrer deux fois avec les mêmes réglages doit restituer le message exact."""
        cfg = dict(
            rotors=("III", "I", "V"),
            reflector="UKW-B",
            positions="XQM",
            ring_settings="BGD",
            plugboard_pairs=["AD", "FT", "HL", "JK", "MO", "QV"],
        )
        msg = "LA MACHINE ENIGMA EST COMPLETEMENT REVERSIBLE MEME AVEC ZZZ"
        m1 = EnigmaMachine(**cfg)
        cipher = m1.process_text(msg)
        m2 = EnigmaMachine(**cfg)
        plain = m2.process_text(cipher)
        self.assertEqual(plain, msg.replace(" ", ""))

    def test_no_letter_encrypts_to_itself(self):
        """Propriété fondamentale du réflecteur : E(x) != x pour toute lettre."""
        m = EnigmaMachine(rotors=("I", "II", "III"), reflector="UKW-B", positions="MCK")
        text = "A" * 500
        cipher = m.process_text(text)
        self.assertTrue(all(a != b for a, b in zip(text, cipher)))

    def test_double_stepping_anomaly(self):
        """Séquence célèbre du double-stepping : ADU -> ADV -> AEW -> BFX -> BFY."""
        m = EnigmaMachine(rotors=("I", "II", "III"), reflector="UKW-B", positions="ADU")
        expected = ["ADV", "AEW", "BFX", "BFY"]
        observed = []
        for _ in range(4):
            m.encrypt_letter("A")
            observed.append(m.rotor_positions)
        self.assertEqual(observed, expected)

    def test_letter_z_not_skipped(self):
        """Vérifie que le bug de la lettre Z est définitivement corrigé."""
        m = EnigmaMachine(rotors=("I", "II", "III"), reflector="UKW-B", positions="AAA")
        out = m.encrypt_letter("Z")
        self.assertNotEqual(out, "Z")

    def test_rejewski_plugboard_invariance(self):
        """Théorème de Rejewski : les longueurs de cycles AD, BE, CF sont invariantes au plugboard."""
        c1 = rejewski_characteristic_cycles(("I", "II", "III"), "UKW-B", "KLM")
        c2 = rejewski_characteristic_cycles(
            ("I", "II", "III"),
            "UKW-B",
            "KLM",
            plugboard_pairs=["AB", "CD", "EF", "GH", "IJ", "KL", "MN", "OP", "QR", "ST"],
        )
        self.assertEqual(c1, c2)

    def test_crib_attack(self):
        """Vérifie que l'attaque par mot probable retrouve la bonne position de rotors."""
        m = EnigmaMachine(rotors=("I", "II", "III"), reflector="UKW-B", positions="BHK")
        cipher = m.process_text("WETTERBERICHTVOMDIENSTAG")
        hits = crack_positions_by_crib(
            cipher, "WETTERBERICHT", rotors=("I", "II", "III"), reflector="UKW-B", offset=0
        )
        positions_found = [h[0] for h in hits]
        self.assertIn("BHK", positions_found)


if __name__ == "__main__":
    unittest.main()
