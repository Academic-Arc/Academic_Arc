from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.limiter import limiter

from fastapi import Depends, FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.sessions import SessionMiddleware

from app.database import Base, engine, get_db, settings

from app.models.user import User
from app.models.like import PostLike
from app.models.saved_post import SavedPost
from app.models.comment import PostComment
from app.models.report import Report
from app.models.student import Student
from app.models.feedback import Feedback
from app.models.submission import Submission
from app.models.featured import SpecialFeature
from app.models.notification import Notification
from app.models.oauth_account import OAuthAccount
from app.models.blog import Blog

from app.routes.auth import router as auth_router
from app.routes.admin import router as admin_router
from app.routes.report import router as report_router
from app.routes.student import router as student_router
from app.routes.featured import router as featured_router
from app.routes.feedback import router as feedback_router
from app.routes.submission import router as submission_router
from app.routes.notification import router as notification_router
from app.routes.blog import router as blog_router
from app.services.facebook import close_facebook_browser


try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print("Warning: Base.metadata.create_all error:", e)


app = FastAPI(
    title="Academic Arc API"
)

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        return response


app.add_middleware(SecurityHeadersMiddleware)

is_production = settings.FRONTEND_URL.startswith("https://")

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SECRET_KEY,
    same_site="none" if is_production else "lax",
    https_only=is_production
)

app.state.limiter = limiter
app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173",
                   "https://academicarc.in",
                   "https://www.academicarc.in"
                   ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(report_router)
app.include_router(student_router)
app.include_router(featured_router)
app.include_router(feedback_router)
app.include_router(submission_router)
app.include_router(notification_router)
app.include_router(blog_router)


@app.get("/")
def root():
    return {
        "message": "Academic Arc API is running"
    }

@app.get("/health")
def health():
    return {
        "status": "ok"
    }


@app.get("/sitemap.xml", include_in_schema=False)
def dynamic_sitemap(db: Session = Depends(get_db)):
    base_url = "https://academicarc.in"
    static_routes = [
        ("/", "daily", "1.0"),
        ("/category/All", "daily", "0.9"),
        ("/category/Writing", "daily", "0.8"),
        ("/category/Drawing", "daily", "0.8"),
        ("/category/Poem", "daily", "0.8"),
        ("/category/Song", "daily", "0.8"),
        ("/category/Instrumental", "daily", "0.8"),
        ("/category/Dance", "daily", "0.8"),
        ("/blogs", "weekly", "0.8"),
        ("/about", "monthly", "0.6"),
        ("/privacy-policy", "yearly", "0.4"),
    ]

    urls = [
        f"  <url>\n    <loc>{base_url}{path}</loc>\n    <changefreq>{freq}</changefreq>\n    <priority>{priority}</priority>\n  </url>"
        for path, freq, priority in static_routes
    ]

    try:
        published_blogs = (
            db.query(Blog)
            .filter(Blog.is_published == True)
            .order_by(Blog.created_at.desc())
            .all()
        )
        for blog in published_blogs:
            lastmod = (
                f"\n    <lastmod>{blog.created_at.strftime('%Y-%m-%d')}</lastmod>"
                if blog.created_at
                else ""
            )
            urls.append(
                f"  <url>\n    <loc>{base_url}/blog/{blog.id}</loc>{lastmod}\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>"
            )
    except Exception as e:
        print("Dynamic sitemap blog query error:", e)

    xml_content = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )
    return Response(content=xml_content, media_type="application/xml")


@app.on_event("startup")
def startup_event():
    from app.database import SessionLocal
    from app.routes.notification import cleanup_expired_read_notifications
    db = SessionLocal()
    try:
        cleanup_expired_read_notifications(db)
    except Exception as e:
        print("Startup notification cleanup error:", e)
    finally:
        db.close()


@app.on_event("shutdown")
async def shutdown_event():
    await close_facebook_browser()
