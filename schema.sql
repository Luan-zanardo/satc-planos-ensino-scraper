-- Tabela para armazenar as disciplinas/matérias
CREATE TABLE IF NOT EXISTS disciplinas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    professor VARCHAR(255),
    turma VARCHAR(100),
    periodo VARCHAR(50),
    fase VARCHAR(50),
    horario VARCHAR(255),
    sala VARCHAR(255),
    modalidade VARCHAR(100),
    creditos VARCHAR(50),
    professor_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    
    -- Restrição para garantir que não tenhamos duplicatas exatas
    CONSTRAINT disciplinas_nome_turma_periodo_unique UNIQUE (nome, turma, periodo)
);

-- Tabela para armazenar as aulas (conteúdo programático) de cada disciplina
CREATE TABLE IF NOT EXISTS aulas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    disciplina_id UUID REFERENCES disciplinas(id) ON DELETE CASCADE,
    numero VARCHAR(50),
    data DATE,
    dia_da_semana VARCHAR(50),
    modalidade VARCHAR(50),
    tipo VARCHAR(50),
    descricao TEXT,
    texto_original TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Índices recomendados para otimização de consultas
CREATE INDEX IF NOT EXISTS idx_disciplinas_periodo ON disciplinas(periodo);
CREATE INDEX IF NOT EXISTS idx_aulas_disciplina_id ON aulas(disciplina_id);
CREATE INDEX IF NOT EXISTS idx_aulas_data ON aulas(data);

-- Desativa o Row-Level Security (RLS) para permitir que o script insira/leia diretamente sem restrições
ALTER TABLE disciplinas DISABLE ROW LEVEL SECURITY;
ALTER TABLE aulas DISABLE ROW LEVEL SECURITY;

