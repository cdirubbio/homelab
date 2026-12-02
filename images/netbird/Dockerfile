FROM alpine:3.22
ARG NB_VERSION=0.84.1
ARG NB_SHA256=f15fa32026307d58e41f8a7905d5f5448f902b3cb9af912f807fcc90aba18ded
RUN apk add --no-cache bash ca-certificates ip6tables iproute2 iptables nftables \
 && wget -qO /tmp/nb.tgz https://github.com/netbirdio/netbird/releases/download/v${NB_VERSION}/netbird_${NB_VERSION}_linux_amd64.tar.gz \
 && echo "${NB_SHA256}  /tmp/nb.tgz" | sha256sum -c - \
 && tar -xzf /tmp/nb.tgz -C /usr/local/bin netbird && rm /tmp/nb.tgz \
 && mkdir -p /var/log/netbird
ENV NETBIRD_BIN="/usr/local/bin/netbird" \
    NB_LOG_FILE="console" \
    NB_DAEMON_ADDR="unix:///var/run/netbird.sock" \
    NB_ENABLE_CAPTURE="false" \
    NB_ENTRYPOINT_SERVICE_TIMEOUT="30"
COPY netbird-entrypoint.sh /usr/local/bin/netbird-entrypoint.sh
RUN chmod +x /usr/local/bin/netbird-entrypoint.sh
ENTRYPOINT ["/usr/local/bin/netbird-entrypoint.sh"]
