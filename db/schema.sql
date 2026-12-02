-- Apoyo Familias — esquema PostgreSQL
-- Ejecutar con: npm run db:migrate

CREATE TABLE IF NOT EXISTS users (
  id            bigserial PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'family' CHECK (role IN ('family', 'admin')),
  commune       text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS diagnoses (
  id           bigserial PRIMARY KEY,
  name         text NOT NULL UNIQUE,
  slug         text NOT NULL UNIQUE,
  emoji        text,
  summary      text,
  signs        jsonb NOT NULL DEFAULT '[]',
  red_flags    text,
  first_step   text,
  specialist   text,
  age_range    text,
  related      text[] NOT NULL DEFAULT '{}',
  case_example text,
  sort_order   integer NOT NULL DEFAULT 0
);

-- Fichas de condiciones: columnas que se agregan a bases ya existentes.
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS emoji text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS summary text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS signs jsonb NOT NULL DEFAULT '[]';
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS red_flags text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS first_step text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS specialist text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS age_range text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS related text[] NOT NULL DEFAULT '{}';
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS case_example text;
ALTER TABLE diagnoses ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS situations (
  id    bigserial PRIMARY KEY,
  name  text NOT NULL UNIQUE,
  slug  text NOT NULL UNIQUE,
  emoji text
);

CREATE TABLE IF NOT EXISTS guides (
  id            bigserial PRIMARY KEY,
  slug          text NOT NULL UNIQUE,
  title         text NOT NULL,
  summary       text NOT NULL,
  type          text NOT NULL CHECK (type IN ('Guía práctica', 'Rutina', 'Artículo')),
  diagnosis_id  bigint REFERENCES diagnoses(id) ON DELETE SET NULL,
  specialty     text,
  content_html  text NOT NULL,
  sort_order    integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS guide_situations (
  guide_id     bigint NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
  situation_id bigint NOT NULL REFERENCES situations(id) ON DELETE CASCADE,
  PRIMARY KEY (guide_id, situation_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id          bigserial PRIMARY KEY,
  guide_id    bigint NOT NULL REFERENCES guides(id) ON DELETE CASCADE,
  user_id     bigint REFERENCES users(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  body        text NOT NULL,
  status      text NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS specialists (
  id             bigserial PRIMARY KEY,
  name           text NOT NULL,
  specialty      text NOT NULL,
  commune        text NOT NULL,
  workplace      text,
  attention_type text NOT NULL DEFAULT 'Público' CHECK (attention_type IN ('Público', 'Privado', 'Público y privado')),
  phone          text,
  address        text,
  lat            double precision,
  lng            double precision,
  fonasa         boolean NOT NULL DEFAULT false,
  isapre         boolean NOT NULL DEFAULT false,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  review_note    text,
  created_by     bigint REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  verified_at    timestamptz
);

CREATE TABLE IF NOT EXISTS schools (
  id             bigserial PRIMARY KEY,
  name           text NOT NULL,
  dependency     text NOT NULL,
  commune        text NOT NULL,
  phone          text,
  address        text,
  lat            double precision,
  lng            double precision,
  pie_diagnoses  text[] NOT NULL DEFAULT '{}',
  has_openings   boolean NOT NULL DEFAULT false,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  review_note    text,
  created_by     bigint REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  verified_at    timestamptz
);

CREATE TABLE IF NOT EXISTS hospitals (
  id             bigserial PRIMARY KEY,
  name           text NOT NULL,
  subtitle       text,
  commune        text NOT NULL,
  attention_type text NOT NULL DEFAULT 'Público' CHECK (attention_type IN ('Público', 'Privado', 'Público y privado')),
  phone          text,
  address        text,
  lat            double precision,
  lng            double precision,
  hours          text,
  fonasa         boolean NOT NULL DEFAULT false,
  isapre         boolean NOT NULL DEFAULT false,
  specialists    text,
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  review_note    text,
  created_by     bigint REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  verified_at    timestamptz
);

CREATE TABLE IF NOT EXISTS benefits (
  id          bigserial PRIMARY KEY,
  name        text NOT NULL,
  scope       text NOT NULL CHECK (scope IN ('Nacional', 'Regional', 'Municipal')),
  organization text,
  description text NOT NULL,
  links       jsonb NOT NULL DEFAULT '[]',
  category    text NOT NULL DEFAULT 'beneficio' CHECK (category IN ('beneficio', 'beca')),
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS laws (
  id          bigserial PRIMARY KEY,
  name        text NOT NULL,
  year        text,
  description text NOT NULL,
  link_url    text,
  link_label  text,
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS children (
  id           bigserial PRIMARY KEY,
  user_id      bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  birthdate    date,
  diagnosis_id bigint REFERENCES diagnoses(id) ON DELETE SET NULL,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS milestones (
  id          bigserial PRIMARY KEY,
  child_id    bigint NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  title       text NOT NULL,
  happened_on date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointments (
  id              bigserial PRIMARY KEY,
  child_id        bigint NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  title           text NOT NULL,
  scheduled_on    date NOT NULL,
  specialist_name text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS session (
  sid    varchar NOT NULL COLLATE "default",
  sess   json NOT NULL,
  expire timestamp(6) NOT NULL,
  CONSTRAINT session_pkey PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE
);

-- Columnas agregadas después de la primera versión del esquema.
ALTER TABLE specialists ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE specialists ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE specialists ADD COLUMN IF NOT EXISTS lng double precision;
ALTER TABLE specialists ADD COLUMN IF NOT EXISTS review_note text;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS lng double precision;
ALTER TABLE schools ADD COLUMN IF NOT EXISTS review_note text;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS lng double precision;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS review_note text;

CREATE INDEX IF NOT EXISTS idx_guides_sort ON guides (sort_order);
CREATE INDEX IF NOT EXISTS idx_diagnoses_sort ON diagnoses (sort_order);
CREATE INDEX IF NOT EXISTS idx_comments_guide ON comments (guide_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_specialists_status ON specialists (status);
CREATE INDEX IF NOT EXISTS idx_schools_status ON schools (status);
CREATE INDEX IF NOT EXISTS idx_hospitals_status ON hospitals (status);
CREATE INDEX IF NOT EXISTS idx_children_user ON children (user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_child ON appointments (child_id, scheduled_on);
CREATE INDEX IF NOT EXISTS idx_milestones_child ON milestones (child_id, happened_on);
CREATE INDEX IF NOT EXISTS idx_session_expire ON session (expire);
