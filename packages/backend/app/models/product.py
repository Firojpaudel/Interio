from sqlalchemy import Column, String, Float, JSON, ARRAY, Boolean
from app.core.database import Base
import uuid

class Product(Base):
    __tablename__ = "products"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, index=True)
    description = Column(String)
    
    # Visualizer Props
    dimensions = Column(JSON) # {width, depth, height, unit}
    materials = Column(JSON)  # List of materials
    colors = Column(JSON)     # List of hex codes
    
    # Media
    image_url = Column(String)
    model_3d_url = Column(String, nullable=True) # GLB/GLTF URL for AR
    
    # Commerce
    purchase_url = Column(String)
    price = Column(Float)
    currency = Column(String, default="USD")
    in_stock = Column(Boolean, default=True)
    
    # Search
    style_tags = Column(JSON) # Use JSON for array compatibility
    category = Column(String, index=True)
