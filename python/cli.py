"""Interface en ligne de commande pour tester Enigma Lab."""

from enigma import EnigmaMachine
from cryptanalyse import crack_positions_by_crib, rejewski_characteristic_cycles


def main() -> None:
    print("=" * 60)
    print("  ENIGMA LAB — Simulateur & Cryptanalyse (Enigma I)")
    print("=" * 60)

    machine = EnigmaMachine(
        rotors=("I", "II", "III"),
        reflector="UKW-B",
        positions="QWE",
        ring_settings="AAA",
        plugboard_pairs=["AD", "FT", "HL", "JK", "MO", "QV"],
    )

    message = "WETTERBERICHT NORMANDIE"
    cipher = machine.process_text(message, keep_spaces=True)
    print(f"Clair   : {message}")
    print(f"Chiffré : {cipher}")

    # Déchiffrement (symétrie exacte)
    machine.set_positions("QWE")
    decoded = machine.process_text(cipher, keep_spaces=True)
    print(f"Décodé  : {decoded}")

    # Démonstration de l'invariance des cycles de Rejewski face au plugboard
    c_sans = rejewski_characteristic_cycles(("I", "II", "III"), "UKW-B", "QWE")
    c_avec = rejewski_characteristic_cycles(
        ("I", "II", "III"), "UKW-B", "QWE", plugboard_pairs=["AD", "FT", "HL", "JK", "MO", "QV"]
    )
    print("
--- Cycles de Marian Rejewski (indépendants du plugboard !) ---")
    print("Sans plugboard :", c_sans)
    print("Avec plugboard :", c_avec)
    print("Identiques ?   :", c_sans == c_avec)

    # Attaque par mot probable (Crib)
    print("
--- Attaque par Crib ('WETTERBERICHT') ---")
    hits = crack_positions_by_crib(
        cipher,
        "WETTERBERICHT",
        rotors=("I", "II", "III"),
        reflector="UKW-B",
        plugboard_pairs=["AD", "FT", "HL", "JK", "MO", "QV"],
    )
    for pos, off, plain in hits:
        print(f"Trouvé ! Positions={pos} | Décalage={off} | Texte={plain}")


if __name__ == "__main__":
    main()
