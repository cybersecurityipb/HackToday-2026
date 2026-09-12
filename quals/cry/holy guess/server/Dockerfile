FROM sagemath/sagemath:latest

USER root
WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN sage -pip install --no-cache-dir -r /app/requirements.txt

COPY --chown=sage:sage chall.sage /app/chall.sage

USER sage

EXPOSE 5000

# Reset the base image entrypoint so Sage starts once and stays resident.
ENTRYPOINT []
CMD ["sage", "/app/chall.sage"]
