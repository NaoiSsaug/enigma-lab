# Enigma Lab — Moteur Python, Simulateur Web & Animations Manim

Projet complet autour de la machine **Enigma I** (Wehrmacht / Luftwaffe), prêt à être hébergé gratuitement sur **GitHub + GitHub Pages**.

## Contenu du dépôt

```text
enigma-lab/
├── python/                  # Moteur Enigma I historiquement fidèle + Cryptanalyse
│   ├── rotors.py            # Tables officielles des rotors I-V, encoches et UKW-B/C
│   ├── enigma.py            # POO : Rotor, Reflector, Plugboard, EnigmaMachine, double-stepping
│   ├── cryptanalyse.py      # Cycles de Marian Rejewski & attaque par mot probable (Crib)
│   ├── cli.py               # Démonstration interactive en ligne de commande
│   └── test_enigma.py       # 7 tests unitaires (vecteurs historiques, double-stepping, Rejewski)
├── manim/                   # 3 scènes pédagogiques animées (Manim Community)
│   ├── trajet_signal.py     # Trajet aller/retour d'une lettre dans la machine
│   ├── double_stepping.py   # Explication de la séquence ADU -> ADV -> AEW -> BFX
│   └── cycles_rejewski.py   # Invariance des cycles par conjugaison
├── docs/                    # Simulateur Web statique prêt pour GitHub Pages
│   ├── index.html
│   ├── style.css
│   └── app.js
└── .github/workflows/       # Automatisation CI (tests) et rendu Manim
```

## Déploiement sur GitHub Pages (2 minutes)

1. Créez un nouveau dépôt GitHub (ex. `enigma-lab`) et poussez ce dossier sur la branche `main`.
2. Allez dans **Settings → Pages**.
3. Dans **Build and deployment**, sélectionnez **Deploy from a branch**, choisissez `main` et le dossier `/docs`, puis cliquez sur **Save**.
4. Votre simulateur interactif est en ligne !
5. *(Optionnel)* Pour générer automatiquement les vidéos Manim dans le site, allez dans l'onglet **Actions → Rendu Animations Manim → Run workflow**.

## Utilisation en local (Python)

```bash
# Lancer les tests unitaires
python -m unittest discover -s python -v

# Lancer la démo CLI
python python/cli.py
```

## Rendu Manim en local

```bash
pip install -r requirements.txt
manim -pqh manim/trajet_signal.py TrajetSignalEnigma
manim -pqh manim/double_stepping.py DoubleSteppingEnigma
manim -pqh manim/cycles_rejewski.py CyclesRejewski
```
