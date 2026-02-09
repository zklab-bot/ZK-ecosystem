import json
import logging

from anthropic import Anthropic

from src.config import settings
from src.utils.prompts import DOSSIER_SYSTEM_PROMPT, WEBSITE_SYSTEM_PROMPT

logger = logging.getLogger(__name__)


class ClaudeService:
    def __init__(self):
        self.client = Anthropic(api_key=settings.anthropic_api_key)
        self.model = "claude-sonnet-4-20250514"

    def generate_dossier(self, lead_data: dict) -> dict:
        """Generate a business dossier from lead data using Claude."""
        prompt = f"""Analise esta empresa e gere um dossiê comercial completo.

DADOS DA EMPRESA:
- Nome: {lead_data.get('name', 'N/A')}
- Nome Comercial: {lead_data.get('businessName', lead_data.get('name', 'N/A'))}
- Cidade: {lead_data.get('city', 'N/A')}
- Categoria: {lead_data.get('category', 'N/A')}
- Rating Google: {lead_data.get('rating', 'N/A')}
- Reviews: {lead_data.get('reviewCount', 'N/A')}
- Website: {lead_data.get('website', 'Não possui')}
- Endereço: {lead_data.get('address', 'N/A')}

Gere um dossiê em formato JSON com a seguinte estrutura:
{{
  "summary": "Resumo executivo do negócio em 2-3 parágrafos, incluindo posicionamento de mercado",
  "services": ["Lista de serviços/produtos identificados ou inferidos"],
  "differentiators": ["Diferenciais competitivos identificados ou sugeridos"],
  "brandTone": "Tom de marca recomendado (ex: profissional, acolhedor, moderno, premium)",
  "faq": [
    {{"question": "Pergunta frequente relevante", "answer": "Resposta completa"}},
    {{"question": "Outra pergunta", "answer": "Outra resposta"}}
  ],
  "seoKeywords": ["palavras-chave SEO relevantes para o negócio"],
  "marketScore": 8.5,
  "marketAnalysis": "Breve análise do mercado local e posicionamento",
  "improvementSuggestions": ["Sugestão de melhoria 1", "Sugestão 2"]
}}

REGRAS:
- marketScore deve ser de 0 a 10, baseado no potencial do negócio
- Inclua pelo menos 5 serviços, 3 diferenciais, 5 FAQs, 10 keywords SEO
- O summary deve ser detalhado e profissional
- Todas as respostas em português do Brasil
- Retorne APENAS o JSON válido, sem markdown ou texto extra"""

        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=4000,
                system=DOSSIER_SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            )

            content = response.content[0].text.strip()

            # Clean potential markdown wrapping
            if content.startswith("```json"):
                content = content[7:]
            if content.startswith("```"):
                content = content[3:]
            if content.endswith("```"):
                content = content[:-3]
            content = content.strip()

            result = json.loads(content)

            logger.info(
                f"Dossier generated for {lead_data.get('name')}",
                extra={
                    "model": self.model,
                    "tokens_in": response.usage.input_tokens,
                    "tokens_out": response.usage.output_tokens,
                },
            )

            return result

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Claude dossier response: {e}")
            raise ValueError(f"Invalid JSON from Claude: {e}")
        except Exception as e:
            logger.error(f"Claude dossier generation failed: {e}")
            raise

    def generate_website(self, dossier: dict, lead_data: dict) -> str:
        """Generate a premium HTML website from dossier data using Claude."""
        prompt = f"""Crie um website HTML completo e premium para esta empresa.

DADOS DA EMPRESA:
- Nome: {lead_data.get('name', 'N/A')}
- Cidade: {lead_data.get('city', 'N/A')}
- Categoria: {lead_data.get('category', 'N/A')}
- Telefone: {lead_data.get('phone', '')}
- Email: {lead_data.get('email', '')}
- Endereço: {lead_data.get('address', '')}

DOSSIÊ COMERCIAL:
{json.dumps(dossier, indent=2, ensure_ascii=False)}

REQUISITOS DO WEBSITE:
1. HTML5 completo e válido (DOCTYPE, head, body)
2. Tailwind CSS via CDN (https://cdn.tailwindcss.com)
3. Design moderno, limpo e profissional
4. Totalmente responsivo (mobile-first)
5. SEO otimizado (meta tags, Open Graph, structured data)
6. Seções obrigatórias:
   - Hero com CTA
   - Sobre a empresa (usando summary do dossiê)
   - Serviços/Produtos (usando services)
   - Diferenciais (usando differentiators)
   - FAQ (usando faq)
   - Contato (telefone, email, endereço)
   - Footer com "Developed by ZK Lab"
7. Cores profissionais harmonizadas
8. Ícones via CDN (Heroicons ou similar inline SVG)
9. Smooth scroll para navegação interna
10. Animações CSS sutis

Retorne APENAS o HTML completo, sem explicações ou markdown."""

        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=8000,
                system=WEBSITE_SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            )

            html = response.content[0].text.strip()

            # Clean potential markdown wrapping
            if "```html" in html:
                html = html.split("```html")[1].split("```")[0].strip()
            elif html.startswith("```"):
                html = html[3:]
                if html.endswith("```"):
                    html = html[:-3]
                html = html.strip()

            # Validate it's actual HTML
            if not html.lower().startswith("<!doctype") and not html.lower().startswith("<html"):
                logger.warning("Generated content may not be valid HTML")

            logger.info(
                f"Website generated for {lead_data.get('name')}",
                extra={
                    "model": self.model,
                    "tokens_in": response.usage.input_tokens,
                    "tokens_out": response.usage.output_tokens,
                    "html_length": len(html),
                },
            )

            return html

        except Exception as e:
            logger.error(f"Claude website generation failed: {e}")
            raise


claude_service = ClaudeService()
