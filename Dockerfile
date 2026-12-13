FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m app
COPY backend ./backend
COPY frontend ./frontend
RUN chown -R app /app/backend
USER app
EXPOSE 8080
# Satu worker supaya cache token & batas login 1x/jam berlaku untuk seluruh aplikasi.
CMD ["gunicorn", "--chdir", "backend", "-w", "1", "--threads", "8", "-b", "0.0.0.0:8080", "--access-logfile", "-", "app:app"]