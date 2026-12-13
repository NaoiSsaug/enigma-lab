"""Moteur complet et historiquement fidèle de la machine Enigma I.

Fonctionnalités :
- Rotors historiques I à V avec encoches (notches) et Ringstellung (réglage de bague)
- Anomalie mécanique du double-stepping (double pas du rotor central)
- Réflecteurs UKW-B et UKW-C
- Tableau de connexions (Steckerbrett / Plugboard) jusqu'à 13 paires
- Mode trace détaillé lettre par lettre pour la pédagogie et la visualisation
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

try:
    from .rotors import ALPHABET, HISTORICAL_ROTORS, HISTORICAL_REFLECTORS
except ImportError:
    from rotors import ALPHABET, HISTORICAL_ROTORS, HISTORICAL_REFLECTORS


def _letter_to_index(letter: str) -> int:
    letter = letter.upper()
    if len(letter) != 1 or letter not in ALPHABET:
        raise ValueError(f"Lettre invalide : {letter!r} (attendu A-Z)")
    return ord(letter) - ord("A")


def _index_to_letter(index: int) -> str:
    return ALPHABET[index % 26]


class Rotor:
    """Représente un rotor Enigma avec câblage aller/retour, position et bague."""

    def __init__(
        self,
        name: str,
        wiring: str,
        notch: str,
        position: str = "A",
        ring_setting: str = "A",
    ) -> None:
        self.name = name
        self.wiring_str = wiring.upper()
        if len(self.wiring_str) != 26 or set(self.wiring_str) != set(ALPHABET):
            raise ValueError(f"Câblage invalide pour le rotor {name}")
        self.forward_map = [_letter_to_index(c) for c in self.wiring_str]
        self.backward_map = [0] * 26
        for i, out in enumerate(self.forward_map):
            self.backward_map[out] = i

        self.notch = _letter_to_index(notch)
        self.position = _letter_to_index(position)
        self.ring_setting = _letter_to_index(ring_setting)

    @classmethod
    def from_name(
        cls,
        name: str,
        position: str = "A",
        ring_setting: str = "A",
    ) -> "Rotor":
        if name not in HISTORICAL_ROTORS:
            raise ValueError(f"Rotor inconnu : {name}. Choix : {list(HISTORICAL_ROTORS)}")
        spec = HISTORICAL_ROTORS[name]
        return cls(name, spec["wiring"], spec["notch"], position, ring_setting)

    @property
    def window_letter(self) -> str:
        return _index_to_letter(self.position)

    def at_notch(self) -> bool:
        """Retourne True si le rotor affiche son encoche d'entraînement."""
        return self.position == self.notch

    def step(self) -> None:
        """Avance le rotor d'un cran (modulo 26)."""
        self.position = (self.position + 1) % 26

    def forward(self, signal_idx: int) -> int:
        """Passage aller (de droite à gauche) à travers le rotor."""
        shift = (self.position - self.ring_setting) % 26
        entry = (signal_idx + shift) % 26
        wired = self.forward_map[entry]
        return (wired - shift) % 26

    def backward(self, signal_idx: int) -> int:
        """Passage retour (de gauche à droite) à travers le câblage inverse."""
        shift = (self.position - self.ring_setting) % 26
        entry = (signal_idx + shift) % 26
        wired = self.backward_map[entry]
        return (wired - shift) % 26

    def copy(self) -> "Rotor":
        return Rotor(
            self.name,
            self.wiring_str,
            _index_to_letter(self.notch),
            self.window_letter,
            _index_to_letter(self.ring_setting),
        )


class Reflector:
    """Représente le réflecteur (Umkehrwalze) qui renvoie le courant."""

    def __init__(self, name: str, wiring: str) -> None:
        self.name = name
        self.wiring_str = wiring.upper()
        self.map = [_letter_to_index(c) for c in self.wiring_str]
        # Vérifie que le réflecteur est bien une involution sans point fixe
        for i, out in enumerate(self.map):
            if out == i or self.map[out] != i:
                raise ValueError(f"Réflecteur invalide : {name}")

    @classmethod
    def from_name(cls, name: str = "UKW-B") -> "Reflector":
        if name not in HISTORICAL_REFLECTORS:
            raise ValueError(f"Réflecteur inconnu : {name}")
        return cls(name, HISTORICAL_REFLECTORS[name])

    def reflect(self, signal_idx: int) -> int:
        return self.map[signal_idx]


class Plugboard:
    """Tableau de connexions (Steckerbrett) échangeant des paires de lettres."""

    def __init__(self, pairs: Optional[List[str]] = None) -> None:
        self.mapping = list(range(26))
        self.pairs: List[Tuple[str, str]] = []
        if pairs:
            used = set()
            for pair in pairs:
                clean = pair.strip().upper()
                if not clean:
                    continue
                if len(clean) != 2 or clean[0] not in ALPHABET or clean[1] not in ALPHABET:
                    raise ValueError(f"Paire plugboard invalide : {pair!r}")
                a, b = clean[0], clean[1]
                if a == b:
                    raise ValueError(f"Impossible de câbler une lettre sur elle-même : {pair!r}")
                if a in used or b in used:
                    raise ValueError(f"Lettre déjà câblée dans le plugboard : {pair!r}")
                used.add(a)
                used.add(b)
                ia, ib = _letter_to_index(a), _letter_to_index(b)
                self.mapping[ia] = ib
                self.mapping[ib] = ia
                self.pairs.append((a, b))

    def swap(self, signal_idx: int) -> int:
        return self.mapping[signal_idx]


@dataclass
class LetterTrace:
    """Trace complète du trajet électrique d'une lettre dans Enigma."""
    input_letter: str
    output_letter: str
    rotors_before: str
    rotors_after: str
    after_plugboard_in: str
    after_right_fwd: str
    after_middle_fwd: str
    after_left_fwd: str
    after_reflector: str
    after_left_bwd: str
    after_middle_bwd: str
    after_right_bwd: str


class EnigmaMachine:
    """Machine Enigma I complète à 3 rotors (Gauche, Milieu, Droite)."""

    def __init__(
        self,
        rotors: Tuple[str, str, str] = ("I", "II", "III"),
        reflector: str = "UKW-B",
        positions: str = "AAA",
        ring_settings: str = "AAA",
        plugboard_pairs: Optional[List[str]] = None,
    ) -> None:
        if len(rotors) != 3 or len(positions) != 3 or len(ring_settings) != 3:
            raise ValueError("Enigma I nécessite exactement 3 rotors, 3 positions et 3 bagues.")

        self.left = Rotor.from_name(rotors[0], positions[0], ring_settings[0])
        self.middle = Rotor.from_name(rotors[1], positions[1], ring_settings[1])
        self.right = Rotor.from_name(rotors[2], positions[2], ring_settings[2])
        self.reflector = Reflector.from_name(reflector)
        self.plugboard = Plugboard(plugboard_pairs)

    @property
    def rotor_positions(self) -> str:
        return f"{self.left.window_letter}{self.middle.window_letter}{self.right.window_letter}"

    def set_positions(self, positions: str) -> None:
        if len(positions) != 3:
            raise ValueError("Positions attendues : chaîne de 3 lettres (ex: 'QWE')")
        self.left.position = _letter_to_index(positions[0])
        self.middle.position = _letter_to_index(positions[1])
        self.right.position = _letter_to_index(positions[2])

    def _step_rotors(self) -> None:
        """Avance mécanique des rotors avec gestion exacte du double-stepping."""
        middle_at_notch = self.middle.at_notch()
        right_at_notch = self.right.at_notch()

        if middle_at_notch:
            self.left.step()
            self.middle.step()
            self.right.step()
        elif right_at_notch:
            self.middle.step()
            self.right.step()
        else:
            self.right.step()

    def encrypt_letter_with_trace(self, letter: str) -> LetterTrace:
        """Chiffre une lettre unique et renvoie la trace complète du circuit."""
        rotors_before = self.rotor_positions
        self._step_rotors()
        rotors_after = self.rotor_positions

        idx = _letter_to_index(letter)

        # Aller : Plugboard -> Droite -> Milieu -> Gauche
        s_pb_in = self.plugboard.swap(idx)
        s_r_fwd = self.right.forward(s_pb_in)
        s_m_fwd = self.middle.forward(s_r_fwd)
        s_l_fwd = self.left.forward(s_m_fwd)

        # Réflecteur
        s_ref = self.reflector.reflect(s_l_fwd)

        # Retour : Gauche⁻¹ -> Milieu⁻¹ -> Droite⁻¹ -> Plugboard
        s_l_bwd = self.left.backward(s_ref)
        s_m_bwd = self.middle.backward(s_l_bwd)
        s_r_bwd = self.right.backward(s_m_bwd)
        s_pb_out = self.plugboard.swap(s_r_bwd)

        return LetterTrace(
            input_letter=letter.upper(),
            output_letter=_index_to_letter(s_pb_out),
            rotors_before=rotors_before,
            rotors_after=rotors_after,
            after_plugboard_in=_index_to_letter(s_pb_in),
            after_right_fwd=_index_to_letter(s_r_fwd),
            after_middle_fwd=_index_to_letter(s_m_fwd),
            after_left_fwd=_index_to_letter(s_l_fwd),
            after_reflector=_index_to_letter(s_ref),
            after_left_bwd=_index_to_letter(s_l_bwd),
            after_middle_bwd=_index_to_letter(s_m_bwd),
            after_right_bwd=_index_to_letter(s_r_bwd),
        )

    def encrypt_letter(self, letter: str) -> str:
        """Chiffre une seule lettre (A-Z)."""
        return self.encrypt_letter_with_trace(letter).output_letter

    def process_text(self, text: str, keep_spaces: bool = False) -> str:
        """Chiffre ou déchiffre un texte complet (Enigma est parfaitement symétrique)."""
        out = []
        for ch in text.upper():
            if ch in ALPHABET:
                out.append(self.encrypt_letter(ch))
            elif keep_spaces and ch == " ":
                out.append(" ")
        return "".join(out)
