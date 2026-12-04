-- Schuss-Elo: spelers, kringen, potjes, en wie wat bevestigde.

CREATE TABLE kringen (
    id          TEXT PRIMARY KEY,
    -- De genormaliseerde naam: "Medica" en " medica " zijn één kring.
    slug        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    -- `#RRGGBB`: de kleur van de kroonkurk.
    color       TEXT NOT NULL,
    created_by  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    -- Leeg bij wie enkel met VTK inlogt en wiens adres hier al door een ander account gebruikt werd.
    email           TEXT UNIQUE,
    -- scrypt; leeg bij wie enkel met VTK inlogt.
    password_hash   TEXT,
    -- Het `sub` van vtk.be, voor "Inloggen met VTK".
    vtk_sub         TEXT UNIQUE,
    kring_id        TEXT REFERENCES kringen (id) ON DELETE SET NULL,
    -- Wanneer iemand een kring koos (of "geen kring"). Tot dan vraagt de app eerst die keuze,
    -- en is de speler niet vindbaar als medespeler.
    joined_at       TIMESTAMPTZ,
    -- De Elo, als kommagetal zodat afronden zich niet opstapelt.
    rating          DOUBLE PRECISION NOT NULL DEFAULT 1000,
    peak_rating     DOUBLE PRECISION NOT NULL DEFAULT 1000,
    games           INTEGER NOT NULL DEFAULT 0,
    wins            INTEGER NOT NULL DEFAULT 0,
    last_played_at  TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Een verwijderd account blijft bestaan als naamloze rij: de potjes waarin het speelde,
    -- blijven kloppen voor de anderen.
    deleted_at      TIMESTAMPTZ
);

CREATE INDEX users_rating_idx ON users (rating DESC) WHERE games > 0 AND deleted_at IS NULL;
CREATE INDEX users_kring_idx ON users (kring_id, rating DESC);
CREATE INDEX users_name_idx ON users (lower(name));

-- Een sessie per toestel. Enkel de hash van het token staat hier.
CREATE TABLE sessions (
    token_hash    TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_used_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at    TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- "Inloggen met VTK": de lopende aanvragen (state + PKCE) en de eenmalige codes waarmee
-- de app na afloop haar sessie ophaalt.
CREATE TABLE oauth_states (
    state       TEXT PRIMARY KEY,
    verifier    TEXT NOT NULL,
    return_url  TEXT NOT NULL,
    -- SHA-256 van een geheim dat enkel de app kent die de login startte: zonder dat
    -- geheim is de eenmalige code waardeloos, ook als ze op een verkeerd adres belandt.
    app_challenge TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE login_codes (
    code_hash   TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    app_challenge TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE games (
    id           TEXT PRIMARY KEY,
    -- pending: wacht op bevestiging. verified: drie van de vier zeiden ja, de Elo is toegepast.
    -- rejected: twee zeiden nee. cancelled: de indiener trok het in. expired: niet op tijd.
    status       TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'verified', 'rejected', 'cancelled', 'expired')),
    winner_team  SMALLINT NOT NULL CHECK (winner_team IN (1, 2)),
    created_by   TEXT NOT NULL REFERENCES users (id),
    played_at    TIMESTAMPTZ NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at   TIMESTAMPTZ NOT NULL,
    resolved_at  TIMESTAMPTZ
);
CREATE INDEX games_status_idx ON games (status, expires_at);
CREATE INDEX games_creator_idx ON games (created_by, status);

CREATE TABLE game_players (
    game_id        TEXT NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    user_id        TEXT NOT NULL REFERENCES users (id),
    team           SMALLINT NOT NULL CHECK (team IN (1, 2)),
    approval       TEXT NOT NULL DEFAULT 'pending' CHECK (approval IN ('pending', 'approved', 'rejected')),
    responded_at   TIMESTAMPTZ,
    rating_before  DOUBLE PRECISION,
    rating_after   DOUBLE PRECISION,
    PRIMARY KEY (game_id, user_id)
);
CREATE INDEX game_players_user_idx ON game_players (user_id, approval);

-- De kringen waarmee de lijst begint. Wie de zijne niet vindt, voegt ze toe in de app.
INSERT INTO kringen (id, slug, name, color) VALUES
    ('kring_vtk', 'vtk', 'VTK', '#FFD23F'),
    ('kring_medica', 'medica', 'Medica', '#D7263D'),
    ('kring_ekonomika', 'ekonomika', 'Ekonomika', '#1B998B'),
    ('kring_lbk', 'lbk', 'LBK', '#3E8E41'),
    ('kring_wina', 'wina', 'Wina', '#2E86DE'),
    ('kring_chemika', 'chemika', 'Chemika', '#8E44AD'),
    ('kring_apolloon', 'apolloon', 'Apolloon', '#F39C12'),
    ('kring_politika', 'politika', 'Politika', '#C0392B'),
    ('kring_vrg', 'vrg', 'VRG', '#2C3E50'),
    ('kring_psychologische-kring', 'psychologische-kring', 'Psychologische Kring', '#E84393'),
    ('kring_pedagogische-kring', 'pedagogische-kring', 'Pedagogische Kring', '#00A8CC'),
    ('kring_farmaceutica', 'farmaceutica', 'Farmaceutica', '#16A085'),
    ('kring_historia', 'historia', 'Historia', '#A0522D'),
    ('kring_germania', 'germania', 'Germania', '#6C5CE7');
