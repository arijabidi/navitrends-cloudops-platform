FROM python:3.12-slim

WORKDIR /app
RUN pip install prometheus-client requests

COPY exporter.py /app/

EXPOSE 9095
CMD ["python", "exporter.py"]
