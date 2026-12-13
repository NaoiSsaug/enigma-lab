"""Module de cryptanalyse d'Enigma :
1. Cycles caractéristiques de Marian Rejewski (1932) sur la double clé de message
2. Attaque par mot probable (Crib / esprit Bombe de Turing)
"""

from __future__ import annotations
from itertools import permutations
from typing import Dict, List, Optional, Tuple

try:
    from .enigma import EnigmaMachine
    from .rotors import ALPHABET
except ImportError:
    from enigma import EnigmaMachine
    from rotors import ALPHABET


def find_valid_crib_positions(ciphertext: str, crib: str) -> List[int]:
    """Exploite la faille du réflecteur : aucune lettre ne peut se chiffrer en elle-même.
    Renvoie tous les indices où le mot probable (crib) peut s'aligner sans collision.
    """
    ct = "".join(c for c in ciphertext.upper() if c in ALPHABET)
    cb = "".join(c for c in crib.upper() if c in ALPHABET)
    valid_offsets = []
    for offset in range(len(ct) - len(cb) + 1):
        segment = ct[offset : offset + len(cb)]
        if all(a != b for a, b in zip(segment, cb)):
            valid_offsets.append(offset)
    return valid_offsets


def crack_positions_by_crib(
    ciphertext: str,
    crib: str,
    rotors: Tuple[str, str, str] = ("I", "II", "III"),
    reflector: str = "UKW-B",
    ring_settings: str = "AAA",
    plugboard_pairs: Optional[List[str]] = None,
    offset: Optional[int] = None,
) -> List[Tuple[str, int, str]]:
    """Recherche les positions initiales des rotors (parmi les 26^3 = 17 576)
    compatibles avec un mot probable (crib) à un décalage donné (ou tous les décalages valides).

    Retourne une liste de tuples : (positions_initiales, offset, texte_dechiffre).
    """
    ct = "".join(c for c in ciphertext.upper() if c in ALPHABET)
    cb = "".join(c for c in crib.upper() if c in ALPHABET)

    offsets = [offset] if offset is not None else find_valid_crib_positions(ct, cb)
    if not offsets:
        return []

    results: List[Tuple[str, int, str]] = []
    machine = EnigmaMachine(
        rotors=rotors,
        reflector=reflector,
        positions="AAA",
        ring_settings=ring_settings,
        plugboard_pairs=plugboard_pairs,
    )

    for p0 in range(26):
        for p1 in range(26):
            for p2 in range(26):
                pos_str = ALPHABET[p0] + ALPHABET[p1] + ALPHABET[p2]
                machine.set_positions(pos_str)
                # Test rapide sur la fenêtre maximale nécessaire
                max_end = max(o + len(cb) for o in offsets)
                candidate_prefix = machine.process_text(ct[:max_end])
                for off in offsets:
                    if candidate_prefix[off : off + len(cb)] == cb:
                        machine.set_positions(pos_str)
                        full_plain = machine.process_text(ct)
                        results.append((pos_str, off, full_plain))
    return results


def rejewski_characteristic_cycles(
    rotors: Tuple[str, str, str] = ("I", "II", "III"),
    reflector: str = "UKW-B",
    positions: str = "AAA",
    ring_settings: str = "AAA",
    plugboard_pairs: Optional[List[str]] = None,
) -> Dict[str, List[int]]:
    """Calcule la signature des cycles de Marian Rejewski (permutations AD, BE, CF).

    Dans la procédure allemande d'avant 1940, l'opérateur chiffrait sa clé de 3 lettres
    deux fois de suite (ex: K L M K L M -> 6 lettres).
    La composition des permutations (1ère->4ème, 2ème->5ème, 3ème->6ème) possède une
    structure de cycles STRICTEMENT INDÉPENDANTE du tableau de connexions (plugboard) !
    """
    # Pour chaque lettre X, on chiffre XXXXXX à partir de la position donnée
    pairs = {0: {}, 1: {}, 2: {}}  # AD (0->3), BE (1->4), CF (2->5)
    machine = EnigmaMachine(
        rotors=rotors,
        reflector=reflector,
        positions=positions,
        ring_settings=ring_settings,
        plugboard_pairs=plugboard_pairs,
    )

    for ch in ALPHABET:
        machine.set_positions(positions)
        enc = machine.process_text(ch * 6)
        pairs[0][enc[0]] = enc[3]
        pairs[1][enc[1]] = enc[4]
        pairs[2][enc[2]] = enc[5]

    def cycle_lengths(perm: Dict[str, str]) -> List[int]:
        visited = set()
        lengths = []
        for start in ALPHABET:
            if start in visited:
                continue
            cur = start
            length = 0
            while cur not in visited:
                visited.add(cur)
                cur = perm[cur]
                length += 1
            lengths.append(length)
        return sorted(lengths)

    return {
        "AD": cycle_lengths(pairs[0]),
        "BE": cycle_lengths(pairs[1]),
        "CF": cycle_lengths(pairs[2]),
    }
