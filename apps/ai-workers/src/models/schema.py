import enum

from sqlalchemy import (
    Column,
    String,
    Float,
    Integer,
    DateTime,
    JSON,
    ForeignKey,
    Enum as SQLEnum,
    Text,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from src.services.database import Base


# ─── Enums ────────────────────────────────────────────────


class LeadStatus(str, enum.Enum):
    DISCOVERED = "DISCOVERED"
    DOSSIER_GENERATED = "DOSSIER_GENERATED"
    MATERIALS_READY = "MATERIALS_READY"
    EMAIL_SENT = "EMAIL_SENT"
    CONVERTED = "CONVERTED"
    FAILED = "FAILED"


class MaterialType(str, enum.Enum):
    PROPOSAL = "PROPOSAL"
    WEBSITE = "WEBSITE"
    DOSSIER_PDF = "DOSSIER_PDF"


# ─── Models ───────────────────────────────────────────────


class Lead(Base):
    __tablename__ = "Lead"

    id = Column(String, primary_key=True)
    workerId = Column("workerId", String)
    name = Column(String, nullable=False)
    businessName = Column("businessName", String, nullable=False)
    email = Column(String)
    phone = Column(String)
    address = Column(String)
    city = Column(String)
    category = Column(String)
    rating = Column(Float)
    reviewCount = Column("reviewCount", Integer)
    googleMapsUrl = Column("googleMapsUrl", String)
    website = Column(String)
    status = Column(
        SQLEnum(LeadStatus, name="lead_status_enum"),
        default=LeadStatus.DISCOVERED,
    )
    metadata_ = Column("metadata", JSON)
    createdAt = Column(
        "createdAt", DateTime, server_default=func.now()
    )
    updatedAt = Column(
        "updatedAt",
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Relationships
    dossier = relationship("Dossier", back_populates="lead", uselist=False)
    materials = relationship("Material", back_populates="lead")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "businessName": self.businessName,
            "email": self.email,
            "phone": self.phone,
            "address": self.address,
            "city": self.city,
            "category": self.category,
            "rating": self.rating,
            "reviewCount": self.reviewCount,
            "googleMapsUrl": self.googleMapsUrl,
            "website": self.website,
            "status": self.status.value if self.status else None,
        }


class Dossier(Base):
    __tablename__ = "Dossier"

    id = Column(String, primary_key=True)
    leadId = Column(
        "leadId", String, ForeignKey("Lead.id"), unique=True
    )
    content = Column(JSON, nullable=False)
    summary = Column(Text)
    services = Column(JSON)
    differentiators = Column(JSON)
    brandTone = Column("brandTone", String)
    faq = Column(JSON)
    seoKeywords = Column("seoKeywords", JSON)
    marketScore = Column("marketScore", Float)
    generatedBy = Column("generatedBy", String)
    createdAt = Column(
        "createdAt", DateTime, server_default=func.now()
    )

    # Relationships
    lead = relationship("Lead", back_populates="dossier")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "leadId": self.leadId,
            "summary": self.summary,
            "services": self.services,
            "differentiators": self.differentiators,
            "brandTone": self.brandTone,
            "faq": self.faq,
            "seoKeywords": self.seoKeywords,
            "marketScore": self.marketScore,
            "generatedBy": self.generatedBy,
        }


class Material(Base):
    __tablename__ = "Material"

    id = Column(String, primary_key=True)
    leadId = Column("leadId", String, ForeignKey("Lead.id"))
    type = Column(
        SQLEnum(MaterialType, name="material_type_enum")
    )
    htmlContent = Column("htmlContent", Text)
    htmlPath = Column("htmlPath", String)
    pdfPath = Column("pdfPath", String)
    generatedBy = Column("generatedBy", String)
    createdAt = Column(
        "createdAt", DateTime, server_default=func.now()
    )

    # Relationships
    lead = relationship("Lead", back_populates="materials")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "leadId": self.leadId,
            "type": self.type.value if self.type else None,
            "htmlPath": self.htmlPath,
            "pdfPath": self.pdfPath,
            "generatedBy": self.generatedBy,
        }
