"""Tables historiques officielles de la machine Enigma I (Wehrmacht / Luftwaffe)."""

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

# Câblages internes (entrée A..Z -> sortie) et encoches de rotation (notches)
HISTORICAL_ROTORS = {
    "I":   {"wiring": "EKMFLGDQVZNTOWYHXUSPAIBRCJ", "notch": "Q"},
    "II":  {"wiring": "AJDKSIRUXBLHWTMCQGZNPYFVOE", "notch": "E"},
    "III": {"wiring": "BDFHJLCPRTXVZNYEIWGAKMUSQO", "notch": "V"},
    "IV":  {"wiring": "ESOVPZJAYQUIRHXLNFTGKDCMWB", "notch": "J"},
    "V":   {"wiring": "VZBRGITYUPSDNHLXAWMJQOFECK", "notch": "Z"},
}

# Réflecteurs (Umkehrwalzen) — involutions sans point fixe
HISTORICAL_REFLECTORS = {
    "UKW-B": "YRUHQSLDPXNGOKMIEBFZCWVJAT",
    "UKW-C": "FVPJIAOYEDRZXWGCTKUQSBNMHL",
}
