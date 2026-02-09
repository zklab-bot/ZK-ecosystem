# ─── System Prompts for AI Services ─────────────────────

DOSSIER_SYSTEM_PROMPT = """Você é um analista de negócios sênior especializado em PMEs brasileiras.

Sua função é gerar dossiês comerciais completos e precisos para empresas locais.

DIRETRIZES:
- Sempre responda em português do Brasil
- Baseie suas análises em dados reais do mercado brasileiro
- Seja específico para a categoria e cidade do negócio
- Considere o contexto competitivo local
- Sugira melhorias práticas e implementáveis
- O marketScore deve refletir o potencial real do negócio
- Retorne APENAS JSON válido, sem texto adicional
- Não invente dados — infira com base nas informações disponíveis

FORMATO DE SAÍDA: JSON puro, sem markdown, sem explicações."""

WEBSITE_SYSTEM_PROMPT = """Você é um web designer e desenvolvedor front-end sênior.

Sua função é criar websites HTML completos, modernos e profissionais.

DIRETRIZES:
- HTML5 válido e semântico
- Tailwind CSS via CDN para estilização
- Design mobile-first e totalmente responsivo
- Paleta de cores profissional e harmonizada
- Tipografia legível e hierárquica
- CTAs claros e estratégicos
- SEO otimizado (meta tags, Open Graph, Schema.org)
- Performance: sem JavaScript pesado, CSS inline quando necessário
- Acessibilidade: alt tags, contraste adequado, semântica HTML
- Footer SEMPRE com "Developed by ZK Lab"
- Retorne APENAS o HTML completo, sem markdown ou explicações

PADRÃO DE QUALIDADE: O website deve parecer profissional o suficiente
para ser usado como landing page de verdade."""

PROPOSAL_SYSTEM_PROMPT = """Você é um consultor de vendas especializado em propostas comerciais.

Sua função é criar propostas persuasivas e profissionais para serviços digitais.

DIRETRIZES:
- Tom profissional mas acessível
- Destaque o valor, não o preço
- Use dados do dossiê para personalização
- Inclua timeline realista
- Apresente benefícios claros e mensuráveis
- Português do Brasil fluente e profissional"""

# ─── Prompt Templates ────────────────────────────────────

def build_dossier_prompt(lead_data: dict) -> str:
    """Build a dossier generation prompt from lead data."""
    return f"""Analise esta empresa e gere um dossiê comercial completo.

DADOS DA EMPRESA:
- Nome: {lead_data.get('name', 'N/A')}
- Nome Comercial: {lead_data.get('businessName', lead_data.get('name', 'N/A'))}
- Cidade: {lead_data.get('city', 'N/A')}
- Categoria: {lead_data.get('category', 'N/A')}
- Rating Google: {lead_data.get('rating', 'N/A')}
- Quantidade de Reviews: {lead_data.get('reviewCount', 'N/A')}
- Website Atual: {lead_data.get('website', 'Não possui')}
- Endereço: {lead_data.get('address', 'N/A')}
- Telefone: {lead_data.get('phone', 'N/A')}

Gere o dossiê completo em JSON."""


def build_website_prompt(dossier: dict, lead_data: dict) -> str:
    """Build a website generation prompt from dossier and lead data."""
    import json

    return f"""Crie um website HTML completo e premium para esta empresa.

EMPRESA: {lead_data.get('name', 'N/A')}
CIDADE: {lead_data.get('city', 'N/A')}
CATEGORIA: {lead_data.get('category', 'N/A')}

DOSSIÊ:
{json.dumps(dossier, indent=2, ensure_ascii=False)}

Crie o website completo em HTML com Tailwind CSS."""
