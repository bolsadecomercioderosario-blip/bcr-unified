"""
Módulo Disponibilidad — relevamiento simple de disponibilidad horaria.

Cada persona carga su nombre y marca en qué franjas está disponible. Sin login.
Las franjas se guardan como JSON de strings opacos (ej. "d1-18") en una sola
columna — el backend no interpreta el día/hora, eso lo arma el frontend, así que
el mismo módulo sirve para cualquier combinación de días y horarios.

Tabla propia (`disp_ensayo_responses`) para no mezclarse con relevamientos
anteriores que puedan haber quedado huérfanos en la DB.
"""
from datetime import datetime
from typing import List

from pydantic import BaseModel
from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


class DispResponse(Base):
    __tablename__ = "disp_ensayo_responses"
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(200), nullable=False)
    slots = Column(Text, default="[]")   # JSON: ["d1-18", "d3-20", ...]
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ResponseIn(BaseModel):
    name: str
    slots: List[str] = []


class AdminLogin(BaseModel):
    password: str
