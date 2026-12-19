import os
import secrets

from flask import Flask

from . import db


def create_app():
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(32),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=bool(db.IS_PG),
        MAX_CONTENT_LENGTH=300 * 1024 * 1024,  # venue model uploads
        JSON_SORT_KEYS=False,
    )
    if not os.environ.get("SECRET_KEY"):
        app.logger.warning("SECRET_KEY is not set: sessions will reset on every restart.")

    app.teardown_appcontext(db.close_db)

    from .util import register_security
    register_security(app)

    from .auth import bp as auth_bp
    from .views import bp as views_bp
    from .api import bp as api_bp
    from .venue_models import bp as models_bp
    from .calls import bp as calls_bp
    from .feed import bp as feed_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(models_bp)
    app.register_blueprint(views_bp)
    app.register_blueprint(api_bp, url_prefix="/api")
    app.register_blueprint(calls_bp, url_prefix="/api")
    app.register_blueprint(feed_bp, url_prefix="/api")

    with app.app_context():
        db.init_db()
    from .venue_models import PERSISTENT
    if not PERSISTENT:
        app.logger.warning("MODELS_DIR is not set: uploaded venue models will be lost on the next deploy. Add a Railway Volume.")
    return app
