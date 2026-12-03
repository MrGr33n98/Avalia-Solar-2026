# frozen_string_literal: true

module Markets
  # Separate from legacy BR location validation and public catalog queries.
  module UsDirectory
    STATES = {
      'AL'=>'Alabama', 'AK'=>'Alaska', 'AZ'=>'Arizona', 'AR'=>'Arkansas',
      'CA'=>'California', 'CO'=>'Colorado', 'CT'=>'Connecticut', 'DE'=>'Delaware',
      'DC'=>'District of Columbia', 'FL'=>'Florida', 'GA'=>'Georgia', 'HI'=>'Hawaii',
      'ID'=>'Idaho', 'IL'=>'Illinois', 'IN'=>'Indiana', 'IA'=>'Iowa', 'KS'=>'Kansas',
      'KY'=>'Kentucky', 'LA'=>'Louisiana', 'ME'=>'Maine', 'MD'=>'Maryland',
      'MA'=>'Massachusetts', 'MI'=>'Michigan', 'MN'=>'Minnesota', 'MS'=>'Mississippi',
      'MO'=>'Missouri', 'MT'=>'Montana', 'NE'=>'Nebraska', 'NV'=>'Nevada',
      'NH'=>'New Hampshire', 'NJ'=>'New Jersey', 'NM'=>'New Mexico', 'NY'=>'New York',
      'NC'=>'North Carolina', 'ND'=>'North Dakota', 'OH'=>'Ohio', 'OK'=>'Oklahoma',
      'OR'=>'Oregon', 'PA'=>'Pennsylvania', 'RI'=>'Rhode Island', 'SC'=>'South Carolina',
      'SD'=>'South Dakota', 'TN'=>'Tennessee', 'TX'=>'Texas', 'UT'=>'Utah',
      'VT'=>'Vermont', 'VA'=>'Virginia', 'WA'=>'Washington', 'WV'=>'West Virginia',
      'WI'=>'Wisconsin', 'WY'=>'Wyoming'
    }.freeze

    module_function

    def enabled?
      ENV['US_MARKET_DIRECTORY_ENABLED'] == 'true'
    end

    def state_code(value)
      return nil unless value.is_a?(String)
      code = value.delete_prefix('US-')
      STATES.key?(code) ? code : nil
    end

    def states
      STATES.sort_by { |_code, name| name }.map { |code, name| { code: "US-#{code}", name: name } }
    end

    def configuration
      { code: 'US', default_locale: 'en-US', currency: 'USD',
        capabilities: { directory: enabled?, paid_ads: false, billing: false, seo_indexing: false } }
    end
  end
end
