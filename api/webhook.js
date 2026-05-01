const AC_API_URL = process.env.AC_API_URL;
const AC_API_KEY = process.env.AC_API_KEY;

const NPS_NOTA_FIELD_ID = "525";
const NPS_GRUPO_FIELD_ID = "526";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = req.body;
    const customer = body?.event?.customer;
    const responses = body?.event?.cf_response?.responses;

    if (!customer?.email || !responses) {
      return res.status(400).json({ error: "Payload inválido" });
    }

    const npsResponse = responses.find((r) => r.type === "nps");
    if (!npsResponse) {
      return res.status(400).json({ error: "Nenhuma resposta NPS encontrada" });
    }

    const nota = parseInt(npsResponse.answer);
    const grupo = nota >= 9 ? "Promotor" : nota >= 7 ? "Neutro" : "Detrator";

    const searchRes = await fetch(
      `${AC_API_URL}/api/3/contacts?email=${encodeURIComponent(customer.email)}`,
      { headers: { "Api-Token": AC_API_KEY } }
    );
    const searchData = await searchRes.json();
    const contact = searchData?.contacts?.[0];

    if (!contact) {
      return res.status(404).json({ error: `Contato não encontrado: ${customer.email}` });
    }

    const contactId = contact.id;

    const updateRes = await fetch(
      `${AC_API_URL}/api/3/contacts/${contactId}`,
      {
        method: "PUT",
        headers: {
          "Api-Token": AC_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contact: {
            fieldValues: [
              { field: NPS_NOTA_FIELD_ID, value: String(nota) },
              { field: NPS_GRUPO_FIELD_ID, value: grupo },
            ],
          },
        }),
      }
    );

    const updateData = await updateRes.json();
    return res.status(200).json({ success: true, contactId, nota, grupo });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}
