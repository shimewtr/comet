import * as fs from 'fs';
import * as path from 'path';

/**
 * カスタムドメイン設定（任意）
 */
export interface DomainConfig {
  /** webに割り当てるドメイン名（例: comet.example.com） */
  domainName: string;
  /**
   * Route 53のホストゾーン名（例: example.com）
   * 指定すると証明書のDNS検証とAレコード作成まで自動で行う
   */
  hostedZoneName?: string;
  /**
   * Route 53以外でDNSを管理する場合、us-east-1で発行済みの証明書ARNを指定する
   * （hostedZoneNameとどちらか一方を指定）
   */
  certificateArn?: string;
}

/**
 * OIDC認証設定（任意）。未設定なら認証なしの公開構成になる
 */
export interface AuthConfig {
  /** OIDCのissuer URL */
  issuer: string;
  /** OIDCクライアントID（秘密情報ではない） */
  clientId: string;
  /**
   * confidential clientで使うSecrets ManagerのシークレットID（任意）。
   * 未指定なら従来どおりPKCE public clientとしてコード交換する。
   */
  clientSecretId?: string;
  /** client secretを保存したリージョン（未指定ならデプロイ先リージョン） */
  clientSecretRegion?: string;
  /** token endpointで使うclient認証方式（デフォルト: client_secret_basic） */
  clientSecretMethod?: 'client_secret_basic' | 'client_secret_post';
}

/**
 * 環境ごとの設定
 */
export interface CometEnvConfig {
  lambdaMemorySize: number;
  logRetentionDays: number;
  domain?: DomainConfig;
  auth?: AuthConfig;
  /** scripts/deploy.sh が使うAWSプロファイル（CDKスタック自体は参照しない） */
  profile?: string;
}

const DEFAULT_ENV_CONFIGS = {
  dev: {
    lambdaMemorySize: 256,
    logRetentionDays: 3, // 開発環境は短め
  },
  prod: {
    lambdaMemorySize: 512,
    logRetentionDays: 7,
  },
} satisfies Record<string, CometEnvConfig>;

/**
 * 環境設定を読み込む。
 * packages/cdk/comet.config.json、またはCOMET_CONFIGで選択した
 * packages/cdk/comet.config.<name>.json（いずれもgitignore対象）があれば、
 * デフォルト値の上に環境ごとの設定を重ねる。
 * ドメイン・認証などデプロイ先固有の値はすべてこのファイルに置き、
 * リポジトリには含めない。
 */
export function loadEnvConfig(envName: string): CometEnvConfig {
  const base: CometEnvConfig =
    envName === 'prod' ? DEFAULT_ENV_CONFIGS.prod : DEFAULT_ENV_CONFIGS.dev;

  const configName = process.env.COMET_CONFIG?.trim();
  if (configName && !/^[a-zA-Z0-9._-]+$/.test(configName)) {
    throw new Error(
      `COMET_CONFIGには英数字・ピリオド・アンダースコア・ハイフンだけを使用してください（指定値: ${configName}）`
    );
  }

  const configFileName = configName
    ? `comet.config.${configName}.json`
    : 'comet.config.json';
  const configPath = path.join(__dirname, '..', configFileName);
  if (!fs.existsSync(configPath)) {
    if (configName) {
      throw new Error(`設定ファイルが見つかりません: ${configFileName}`);
    }
    return { ...base };
  }

  const file = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
    envs?: Record<string, Partial<CometEnvConfig>>;
  };
  const overrides = file.envs?.[envName] ?? {};

  return { ...base, ...overrides };
}
