# Receitas curl (para agentes, avaliadores e testes manuais)

Variáveis: `WEB=http://localhost:3000`, `API=$WEB`, `KEY=catraca-partner-key` (ver README), cookie jar em `$JAR`.
Resposta de sucesso de formulário = `303` (redirect); erro de validação = `422` com `data-testid="form-error"`.

```bash
# login (organizador A) -> cookie 'sid' no jar
curl -s -c $JAR -o /dev/null -w "%{http_code}\n" -X POST $WEB/login \
  --data-urlencode "email=organizador.a@catraca.test" --data-urlencode "password=catraca123"   # 303

# cadastrar participante novo
curl -s -c $JAR -o /dev/null -w "%{http_code}\n" -X POST $WEB/register \
  --data-urlencode "name=Ana" --data-urlencode "email=ana$RANDOM@example.com" --data-urlencode "password=segredo123"   # 303

# criar evento (como organizador) -> Location: /organizer/events/evt_xxxx
curl -s -b $JAR -i -X POST $WEB/organizer/events/new \
  --data-urlencode "name=E1" --data-urlencode "startsAt=2027-01-15T21:00" \
  --data-urlencode "location=Bar do Zé" --data-urlencode "capacity=2" --data-urlencode "price=100,00" | grep -i '^location'

# publicar / editar / cancelar / check-in
curl -s -b $JAR -o /dev/null -w "%{http_code}\n" -X POST $WEB/organizer/events/$E/publish
curl -s -b $JAR -w "\n%{http_code}\n" -X POST $WEB/organizer/events/$E/edit \
  --data-urlencode "name=E1" --data-urlencode "startsAt=2027-01-15T21:00" --data-urlencode "location=Bar do Zé" \
  --data-urlencode "capacity=3" --data-urlencode "price=150,00"
curl -s -b $JAR -o /dev/null -w "%{http_code}\n" -X POST $WEB/organizer/events/$E/cancel
curl -s -b $JAR -X POST $WEB/organizer/events/$E/checkin --data-urlencode "code=ABCDEFGH" | grep -o 'data-testid="checkin-message"[^<]*<[^>]*>[^<]*'

# gestão do evento (HTML com painel)
curl -s -b $JAR $WEB/organizer/events/$E | grep -o 'data-testid="dash-[a-z]*"[^>]*>[^<]*'

# compra pela vitrine (participante logado)
curl -s -b $JAR -i -X POST $WEB/events/$E/purchase --data-urlencode "cardNumber=4000000000000001" | head -1
curl -s -b $JAR $WEB/my-tickets | grep -o 'data-testid="ticket-row"[^>]*'

# API de parceiros
curl -s -H "X-Api-Key: $KEY" $API/api/partner/events
curl -s -X POST $API/api/partner/events/$E/purchases -H "X-Api-Key: $KEY" -H "Content-Type: application/json" \
  -d '{"buyerEmail":"t2@example.com","cardNumber":"4000000000000004"}'
curl -s -H "X-Api-Key: $KEY" $API/api/partner/tickets/$T
```

Seed (padrão): `organizador.a@catraca.test`, `organizador.b@catraca.test`, `participante@catraca.test`, senha `catraca123`. Chave de parceiro: `catraca-partner-key`.

Vários stacks em paralelo na mesma máquina: `CATRACA_PROJECT=<nome-unico> WEB_PORT=<porta> ./scripts/up.sh` (e o mesmo par em `down.sh`).
`GATEWAY_DELAY_SCALE=0.1` (só para testes) divide os atrasos do gateway; o modo padrão é `1`.
