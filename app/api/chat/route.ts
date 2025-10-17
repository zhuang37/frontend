import { 
  BedrockAgentRuntimeClient, 
  InvokeAgentCommand 
} from "@aws-sdk/client-bedrock-agent-runtime";

export const runtime = 'edge';

export async function POST(req: Request) {
  try {
    const { messages } = await req.json();
    
    if (!messages || !Array.isArray(messages)) {
      return new Response(
        JSON.stringify({ error: 'Invalid messages format' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 获取最后一条用户消息
    const lastMessage = messages[messages.length - 1];
    const userInput = lastMessage?.content || '';

    console.log('Calling Bedrock Agent via AgentCore:', {
      inputLength: userInput.length,
      timestamp: new Date().toISOString()
    });

    // 创建 Bedrock Agent Runtime 客户端
    const client = new BedrockAgentRuntimeClient({
      region: 'us-east-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });

    // 调用 Agent（托管在 AgentCore 上）
    const command = new InvokeAgentCommand({
      agentId: process.env.BEDROCK_AGENT_ID!,
      agentAliasId: process.env.BEDROCK_AGENT_ALIAS_ID!,
      sessionId: `session-${Date.now()}`,
      inputText: userInput,
    });

    const response = await client.send(command);
    
    let fullResponse = '';
    let itineraryData = null;

    // 处理流式响应
    if (response.completion) {
      for await (const event of response.completion) {
        if (event.chunk?.bytes) {
          const text = new TextDecoder().decode(event.chunk.bytes);
          fullResponse += text;
          
          // 尝试提取 JSON 格式的行程数据
          const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
          if (jsonMatch) {
            try {
              itineraryData = JSON.parse(jsonMatch[1]);
              console.log('Found itinerary data');
            } catch (e) {
              console.warn('Failed to parse itinerary JSON:', e);
            }
          }
        }
      }
    }

    console.log('Agent response received:', {
      responseLength: fullResponse.length,
      hasItinerary: !!itineraryData
    });

    // 创建流式响应返回给前端
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        try {
          // 发送响应文本
          if (fullResponse) {
            controller.enqueue(encoder.encode(fullResponse));
          }
          
          // 发送行程 JSON（如果有）
          if (itineraryData) {
            controller.enqueue(encoder.encode('\n\n__ITINERARY_JSON__\n\n'));
            controller.enqueue(encoder.encode(JSON.stringify(itineraryData)));
          }
          
          controller.close();
        } catch (error) {
          console.error('Stream error:', error);
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
      },
    });

  } catch (error) {
    console.error('API route error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        details: error instanceof Error ? error.stack : undefined
      }), 
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}