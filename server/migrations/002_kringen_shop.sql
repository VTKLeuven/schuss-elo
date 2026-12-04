-- Twee kleuren per kring, alle kringen met een schild, muntjes en matten.

ALTER TABLE kringen ADD COLUMN color2 TEXT NOT NULL DEFAULT '#F3F6EE';

-- De kringen en hun kleuren, gehaald uit hun schild.
INSERT INTO kringen (id, slug, name, color, color2) VALUES
    ('kring_alfa', 'alfa', 'Alfa', '#D72827', '#31459C'),
    ('kring_apollonia', 'apollonia', 'Apollonia', '#1E4898', '#49AE32'),
    ('kring_apolloon', 'apolloon', 'Apolloon', '#2B338B', '#78AEDD'),
    ('kring_atlas', 'atlas', 'Atlas', '#02B6EC', '#64B56D'),
    ('kring_babylon', 'babylon', 'Babylon', '#1858A3', '#FCE932'),
    ('kring_bios', 'bios', 'Bios', '#1575EB', '#16181A'),
    ('kring_canonica', 'canonica', 'Canonica', '#D4151C', '#CC8F33'),
    ('kring_chemika', 'chemika', 'Chemika', '#174593', '#16181A'),
    ('kring_cluster', 'cluster', 'Cluster', '#0442D1', '#F3F6EE'),
    ('kring_crimen', 'crimen', 'Crimen', '#2C2929', '#D0CFCF'),
    ('kring_de-kelten', 'de-kelten', 'De Kelten', '#FBFA00', '#FB0000'),
    ('kring_diana', 'diana', 'Diana', '#D92527', '#FCC437'),
    ('kring_docentica', 'docentica', 'Docentica', '#F8BA01', '#770D05'),
    ('kring_ekonomika', 'ekonomika', 'Ekonomika', '#FEEE00', '#23A638'),
    ('kring_eoos', 'eoos', 'Eoos', '#244922', '#CCAA29'),
    ('kring_eros', 'eros', 'Eros', '#93DB15', '#221E20'),
    ('kring_farmaceutica', 'farmaceutica', 'Farmaceutica', '#008101', '#F3F6EE'),
    ('kring_historia', 'historia', 'Historia', '#010080', '#C21315'),
    ('kring_industria', 'industria', 'Industria', '#2A3D91', '#FBEC19'),
    ('kring_kla', 'kla', 'KLA', '#D10005', '#000777'),
    ('kring_katechetika', 'katechetika', 'Katechetika', '#D9322D', '#F1C210'),
    ('kring_lbk', 'lbk', 'LBK', '#0C773B', '#DBAB25'),
    ('kring_mecenas', 'mecenas', 'Mecenas', '#21A40C', '#D70B14'),
    ('kring_medica', 'medica', 'Medica', '#94325B', '#253D6B'),
    ('kring_medisoc', 'medisoc', 'Medisoc', '#069629', '#CB2D24'),
    ('kring_musicologica', 'musicologica', 'Musicologica', '#1E1C14', '#C9A227'),
    ('kring_nfk', 'nfk', 'NFK', '#6DB865', '#231E20'),
    ('kring_pedagogische-kring', 'pedagogische-kring', 'Pedagogische Kring', '#863047', '#FCF203'),
    ('kring_politika', 'politika', 'Politika', '#004A21', '#F3F6EE'),
    ('kring_psychologische-kring', 'psychologische-kring', 'Psychologische Kring', '#E50512', '#F3F6EE'),
    ('kring_soca', 'soca', 'Soca', '#029933', '#FDCA01'),
    ('kring_steil', 'steil', 'StEIL', '#FEEA11', '#FE2000'),
    ('kring_vrg', 'vrg', 'VRG', '#B90506', '#F9B801'),
    ('kring_vtk', 'vtk', 'VTK', '#FEF200', '#2E3091'),
    ('kring_wina', 'wina', 'Wina', '#0059FE', '#FEE700')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, color = EXCLUDED.color, color2 = EXCLUDED.color2;

UPDATE kringen SET color2 = '#F3F6EE' WHERE id = 'kring_germania';

-- Muntjes, en de gekozen mat.
ALTER TABLE users ADD COLUMN coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0);
ALTER TABLE users ADD COLUMN mat TEXT NOT NULL DEFAULT 'klassiek';

-- Wie al speelde, krijgt de muntjes die hij verdiend zou hebben.
UPDATE users SET coins = wins * 10 + (games - wins) * 2;

CREATE TABLE user_mats (
    user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Een id uit SCHUSS_MATS, of `kring:<kring-id>`.
    mat_id     TEXT NOT NULL,
    price      INTEGER NOT NULL,
    bought_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, mat_id)
);

-- Voor de daglimiet: potjes per speler per dag.
CREATE INDEX games_created_idx ON games (created_at);
