Shader "TwoWords/TranslucentOceanSurface"
{
    Properties
    {
        _Color ("Water Tint", Color) = (0.06, 0.58, 0.85, 0.25)
        _FresnelColor ("Fresnel Rim Color", Color) = (0.45, 0.88, 1.0, 0.45)
        _FresnelPower ("Fresnel Power", Range(0.5, 8.0)) = 3.0
        _WaveSpeed ("Wave Speed", Range(0.0, 4.0)) = 1.2
        _WaveScale ("Wave Scale", Range(0.01, 2.0)) = 0.25
        _WaveHeight ("Wave Height", Range(0.0, 0.5)) = 0.08
    }

    SubShader
    {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" "IgnoreProjector"="True" }
        LOD 200

        Cull Off
        ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha

        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            struct appdata
            {
                float4 vertex : POSITION;
                float3 normal : NORMAL;
            };

            struct v2f
            {
                float4 pos : SV_POSITION;
                float3 worldNormal : TEXCOORD0;
                float3 worldPos : TEXCOORD1;
            };

            fixed4 _Color;
            fixed4 _FresnelColor;
            float _FresnelPower;
            float _WaveSpeed;
            float _WaveScale;
            float _WaveHeight;

            v2f vert(appdata v)
            {
                v2f o;
                float4 worldPos = mul(unity_ObjectToWorld, v.vertex);
                float wave = sin(worldPos.x * _WaveScale + _Time.y * _WaveSpeed)
                           * cos(worldPos.z * _WaveScale + _Time.y * _WaveSpeed * 0.8);
                worldPos.y += wave * _WaveHeight;

                o.pos = mul(UNITY_MATRIX_VP, worldPos);
                o.worldNormal = UnityObjectToWorldNormal(v.normal);
                o.worldPos = worldPos.xyz;
                return o;
            }

            fixed4 frag(v2f i) : SV_Target
            {
                float3 viewDir = normalize(_WorldSpaceCameraPos - i.worldPos);
                float3 normal = normalize(i.worldNormal);
                float ndotv = abs(dot(normal, viewDir));
                float fresnel = pow(1.0 - saturate(ndotv), _FresnelPower);

                fixed4 col = lerp(_Color, _FresnelColor, fresnel * 0.65);
                col.a = saturate(lerp(_Color.a, _FresnelColor.a, fresnel));
                return col;
            }
            ENDCG
        }
    }

    FallBack "Transparent/Diffuse"
}
