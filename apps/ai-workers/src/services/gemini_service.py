import json
import logging

import google.generativeai as genai

from src.config import settings
from src.utils.prompts import DOSSIER_SYSTEM_PROMPT

logger = logging.getLogger(__name__)


class GeminiService:
    def __init__(self):
        genai.configure(api_key=settings.google_ai_api_key)
        self.model = genai.GenerativeModel(
            model_name="gemini-pro",
            generation_config={
                "temperature": 0.7,
                "top_p": 0.95,
                "max_output_tokens": 4096,
            },
        )

    def generate_dossier(self, lead_data: dict) -> dict:
        """Generate a business dossier using Gemini as fallback."""
        prompt = f"""Analise esta empresa e gere um dossiê comercial completo.

DADOS DA EMPRESA:
- Nome: {lead_data.get('name', 'N/A')}
- Nome Comercial: {lead_data.get('businessName', lead_data.get('name', 'N/A'))}
- Cidade: {lead_data.get('city', 'N/A')}
- Categoria: {lead_data.get('category', 'N/A')}
- Rating Google: {lead_data.get('rating', 'N/A')}
- Reviews: {lead_data.get('reviewCount', 'N/A')}

Gere um dossiê em formato JSON com a seguinte estrutura:
{{
  "summary": "Resumo executivo do negócio",
  "services": ["serviço 1", "serviço 2"],
  "differentiators": ["diferencial 1"],
  "brandTone": "profissional",
  "faq": [{{"question": "...", "answer": "..."}}],
  "seoKeywords": ["palavra1", "palavra2"],
  "marketScore": 8.5,
  "marketAnalysis": "Análise do mercado local",
  "improvementSuggestions": ["Sugestão 1"]
}}

REGRAS:
- marketScore de 0 a 10
- Mínimo 5 serviços, 3 diferenciais, 5 FAQs, 10 keywords
- Respostas em português do Brasil
- Retorne APENAS JSON válido"""

        try:
            response = self.model.generate_content(prompt)
            content = response.text.strip()

            # Clean markdown wrapping
            if content.startswith("```json"):
                content = content[7:]
            if content.startswith("```"):
                content = content[3:]
            if content.endswith("```"):
                content = content[:-3]
            content = content.strip()

            result = json.loads(content)

            logger.info(
                f"Gemini dossier generated for {lead_data.get('name')}",
            )

            return result

        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Gemini response: {e}")
            raise ValueError(f"Invalid JSON from Gemini: {e}")
        except Exception as e:
            logger.error(f"Gemini dossier generation failed: {e}")
            raise

    def analyze_seo(self, website_html: str, keywords: list[str]) -> dict:
        """Analyze SEO quality of generated website."""
        prompt = f"""Analise este HTML para SEO e retorne um relatório JSON.

KEYWORDS ALVO: {json.dumps(keywords, ensure_ascii=False)}

HTML (primeiros 3000 chars):
{website_html[:3000]}

Retorne JSON:
{{
  "score": 8.5,
  "title_tag": true,
  "meta_description": true,
  "h1_present": true,
  "keyword_density": 0.02,
  "mobile_friendly": true,
  "issues": ["lista de problemas"],
  "suggestions": ["lista de sugestões"]
}}

Retorne APENAS JSON."""

        try:
            response = self.model.generate_content(prompt)
            content = response.text.strip()

            if content.startswith("```json"):
                content = content[7:]
            if content.startswith("```"):
                content = content[3:]
            if content.endswith("```"):
                content = content[:-3]

            return json.loads(content.strip())

        except Exception as e:
            logger.error(f"Gemini SEO analysis failed: {e}")
            return {
                "score": 0,
                "error": str(e),
                "issues": ["Analysis failed"],
                "suggestions": [],
            }


gemini_service = GeminiService()
