from pydantic import BaseModel


class FairnessPayload(BaseModel):
    FNR: dict[str, float]
    disparity: float
    worst_group: str


class RiskBreakdownItem(BaseModel):
    feature: str
    contribution: int


class PredictPayload(BaseModel):
    prediction: str
    confidence: float
    explanation: list[str]
    fairness: FairnessPayload
    mitigation: str
    status: str
    risk_breakdown: list[RiskBreakdownItem]
    top_factor: str
