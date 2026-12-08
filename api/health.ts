export default {
  fetch(request: Request): Response {
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": "application/json",
    };

    if (request.method !== "GET") {
      return new Response(
        JSON.stringify({
          error: "METHOD_NOT_ALLOWED",
        }),
        {
          status: 405,
          headers: {
            ...headers,
            Allow: "GET",
          },
        }
      );
    }

    return new Response(
      JSON.stringify({
        status: "ok",
      }),
      {
        status: 200,
        headers,
      }
    );
  },
};